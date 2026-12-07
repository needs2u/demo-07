import { Resend } from 'resend';
import prisma from '../prismaClient';
import { renderEmail, getLogoAttachments, paragraph, sectionTitle, bullets, callout, otpBlock } from '../utils/emailLayout';
import { randomInt } from 'crypto';
import { SmsTemplateKey, OTP_VALID_MINUTES } from './smsTemplates';
import { missingSmsConfig, sendTemplateSms, SmsRejectedError, toIndianMobile } from './sms';
import { tooOften } from './rateLimit';
import { resendClient } from '../utils/resendClient';

const FROM_EMAIL = 'noreply@needs2u.com';

// Wrong guesses allowed for one code. Nothing limited them before, and a
// script can try every 6-digit code well within the 5 minutes one is valid.
export const MAX_OTP_ATTEMPTS = 5;

// Codes sent to one number or email: one every 30 seconds, five an hour.
// Each send also allows MAX_OTP_ATTEMPTS more guesses, and every SMS costs.
export class OtpTooSoon extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super(`Too many codes requested. Please wait ${retryAfterSeconds >= 120 ? `${Math.ceil(retryAfterSeconds / 60)} minutes` : `${retryAfterSeconds} seconds`} and try again.`);
  }
}
const checkSendLimit = async (storeKey: string) => {
  const wait = (await tooOften(`otp-send-30s:${storeKey}`, 1, 30 * 1000)) ?? (await tooOften(`otp-send-hour:${storeKey}`, 5, 60 * 60 * 1000));
  if (wait !== null) throw new OtpTooSoon(wait);
};

export interface OtpDeliveryOptions {
  // DLT SMS template to send the code with (see lib/smsTemplates.ts)
  smsTemplate?: SmsTemplateKey;
  // Mobile number to text, when the identifier itself is an email
  phone?: string | null;
}

// Stores a code for `storeKey`, replacing any earlier one. Persisted (not
// in-memory) so a Railway restart/redeploy between send and verify can't
// silently drop it — see the OtpRequest model comment.
const storeOtp = (storeKey: string, otpCode: string) => {
  const expiresAt = new Date(Date.now() + OTP_VALID_MINUTES * 60 * 1000);
  return prisma.otpRequest.upsert({
    where: { identifier: storeKey },
    update: { otp: otpCode, expiresAt, attempts: 0 },
    create: { identifier: storeKey, otp: otpCode, expiresAt },
  });
};

// The code to send now: the one already waiting for `storeKey` while it is
// still usable, else a new one. The SMS gateway can take 10-15 seconds, so
// people tap Resend before the first text arrives; with a new code each
// time, the text that arrived first held a code that no longer worked.
// Local development only: with LOCAL_DEV_LOG_OTP=true in backend/.env (and
// never when NODE_ENV is production) every code is 123456 and nothing is
// texted or emailed. Never set LOCAL_DEV_LOG_OTP on a real server. It is also
// ignored on Railway (which sets RAILWAY_* variables), so a stray variable
// can never make every login code 123456 on live.
const LOCAL_DEV_OTP = '123456';
const localDevOtp = () =>
  process.env.LOCAL_DEV_LOG_OTP === 'true'
  && process.env.NODE_ENV !== 'production'
  && !Object.keys(process.env).some((k) => k.startsWith('RAILWAY_'));

const codeToSend = async (storeKey: string): Promise<{ code: string; reused: boolean }> => {
  if (localDevOtp()) return { code: LOCAL_DEV_OTP, reused: false };
  const current = await prisma.otpRequest.findUnique({ where: { identifier: storeKey } });
  if (current && current.expiresAt.getTime() > Date.now() && current.attempts < MAX_OTP_ATTEMPTS) {
    return { code: current.otp, reused: true };
  }
  // Random 6-digit OTP (crypto, not Math.random)
  return { code: randomInt(100000, 1000000).toString(), reused: false };
};

// Undoes storeOtp for a send that went nowhere. A code that was already
// out (reused) stays: that earlier text may still arrive.
const dropUnsentOtp = (storeKey: string, reused: boolean) =>
  reused ? Promise.resolve() : prisma.otpRequest.delete({ where: { identifier: storeKey } }).then(() => undefined, () => undefined);

// What the app shows when neither a text nor an email could go out.
const NOT_SENT_MESSAGE = 'The code could not be sent right now. Please try again in a minute.';

// How long a send waits for the SMS gateway before answering the app.
// Sands often takes 10-15 seconds to answer although the text goes out at
// once; waiting for it made "Get OTP" slow, and when it took longer than our
// limit the app got a server error for a code that then arrived (and had
// been thrown away). The code is saved before sending, so answering early
// is safe: the text works whenever it arrives.
const SMS_ANSWER_WAIT_MS = 3000;

type SmsDispatch = { outcome: 'sent' | 'pending' } | { outcome: 'failed'; error: Error };

// A fault on Sands' side rather than a refusal of this text: it answered
// "Internal server error" (or a 5xx), or never answered at all. Sands often
// delivers the SMS anyway — the user then got a code the app had already
// thrown away, an error on screen, and no code boxes. So these count as
// "may be on its way": the code is kept and the app shows the boxes; if no
// text comes, the user taps Resend once the wait is over.
const mayHaveSent = (error: Error) =>
  error instanceof SmsRejectedError ? error.uncertain : error.name === 'AbortError';

// Starts the text and waits up to SMS_ANSWER_WAIT_MS for the gateway:
// 'sent' when it accepted, 'failed' when it refused it or couldn't be
// reached, 'pending' when it hadn't answered yet or answered with a fault of
// its own (see mayHaveSent). A pending request carries on; onLateFailure
// runs if it then clearly fails.
const dispatchSms = async (
  mobile: string,
  template: SmsTemplateKey,
  code: string,
  onLateFailure?: (error: Error) => void
): Promise<SmsDispatch> => {
  const attempt: Promise<SmsDispatch> = sendTemplateSms(mobile, template, [code]).then(
    () => ({ outcome: 'sent' as const }),
    (error: Error) => {
      if (mayHaveSent(error)) {
        console.warn(`[OTP] SMS gateway fault for ******${mobile.slice(-4)} ("${error.message}"); it may still arrive, so the code is kept`);
        return { outcome: 'pending' as const };
      }
      const how = error instanceof SmsRejectedError ? 'refused' : 'failed';
      console.error(`[OTP] SMS ${how} for ******${mobile.slice(-4)}: ${error.message}`);
      return { outcome: 'failed' as const, error };
    }
  );
  let timer: NodeJS.Timeout | undefined;
  const waited = new Promise<SmsDispatch>((resolve) => {
    timer = setTimeout(() => resolve({ outcome: 'pending' }), SMS_ANSWER_WAIT_MS);
  });
  const first = await Promise.race([attempt, waited]);
  clearTimeout(timer);
  if (first.outcome === 'pending') {
    attempt.then((late) => {
      if (late.outcome === 'failed') onLateFailure?.(late.error);
      else if (late.outcome === 'sent') console.log(`[OTP] SMS to ******${mobile.slice(-4)} accepted after the app was answered`);
    });
  }
  return first;
};

// The code by email (Resend). Throws when it could not be sent.
const sendOtpEmail = async (to: string, otpCode: string): Promise<void> => {
  const resend = resendClient();
  if (!resend) throw new Error('Email is not set up');
  const response = await resend.emails.send({
    from: `Needs2U <${FROM_EMAIL}>`,
    to,
    subject: 'Your Needs2U Verification Code',
    html: renderEmail({
      preheader: `Your Needs2U verification code is ${otpCode}. It is valid for 5 minutes.`,
      title: "Verify it's you",
      subtitle: 'One-time password for your Needs2U account',
      footerNote: 'You are receiving this email because a verification code was requested for this email address on Needs2U.',
      bodyHtml: [
        paragraph('Hello,'),
        paragraph('Use the one-time password (OTP) below to continue in the Needs2U app.'),
        otpBlock(otpCode, 'Valid for 5 minutes'),
        sectionTitle('Keep your account safe'),
        bullets([
          '<strong>Never share this code</strong> with anyone. Needs2U staff will never ask you for it.',
          'Enter it only inside the Needs2U app.',
          'The code works once and expires 5 minutes after it was sent.',
        ]),
        callout(
          "Didn't request this?",
          'You can safely ignore this email. Someone may have entered your details by mistake, and your account stays secure as long as you do not share the code.'
        ),
      ].join(''),
    }),
    attachments: getLogoAttachments(),
  });
  if (response.error) {
    throw new Error(response.error.message || 'Resend API returned an error');
  }
  console.log(`[OTP] Sent OTP to email: ${to}`);
};

// Checks a code against the one stored for `storeKey`. A right code is used
// up; after MAX_OTP_ATTEMPTS wrong ones the code is thrown away.
const checkOtp = async (storeKey: string, code: string): Promise<any> => {
  // The try is counted first, in the same statement that checks the limit,
  // so guesses sent all at once cannot get past it.
  const claimed = await prisma.otpRequest.updateMany({
    where: { identifier: storeKey, attempts: { lt: MAX_OTP_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  const record = await prisma.otpRequest.findUnique({ where: { identifier: storeKey } });
  if (!record) {
    return { status: 'failed', message: 'OTP expired or not requested. Please request a new OTP.' };
  }

  const discard = () => prisma.otpRequest.delete({ where: { identifier: storeKey } }).catch(() => {});
  if (Date.now() > record.expiresAt.getTime()) {
    await discard();
    return { status: 'expired', message: 'OTP has expired. Please request a new OTP.' };
  }
  const tooMany = { status: 'failed', message: 'Too many wrong codes. Please request a new OTP.' };
  if (claimed.count === 0) {
    await discard();
    return tooMany;
  }

  if (String(record.otp).trim() === String(code ?? '').trim()) {
    await discard();
    return { status: 'approved' };
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    await discard();
    return tooMany;
  }
  return { status: 'failed', message: 'Invalid OTP code. Please check the code and try again.' };
};

// Sends a one-time code by SMS (DLT template, when Sands SMS is configured)
// and by email (when an email is known). Succeeds if either one went out.
// The name is historical: delivery has never gone through Twilio.
export const sendTwilioOTP = async (identifier: string, email?: string, options: OtpDeliveryOptions = {}): Promise<any> => {
  const isEmail = identifier.includes('@');
  const storeKey = isEmail ? identifier.toLowerCase().trim() : identifier.replace(/\D/g, '').slice(-10);
  await checkSendLimit(storeKey);

  // Mobile number to text: given, the identifier itself, or the number on
  // the account being signed in to. A partner code goes to the partner
  // account's number and a customer code to the customer account's: someone
  // with both accounts may have a different number, or none, on the other.
  let targetPhone = toIndianMobile(options.phone) || (isEmail ? null : toIndianMobile(identifier));
  if (!targetPhone && isEmail && options.smsTemplate) {
    const byEmail = { email: { equals: storeKey, mode: 'insensitive' as const } };
    const account = options.smsTemplate.startsWith('PARTNER_')
      ? await prisma.worker.findFirst({ where: byEmail, select: { phone: true } })
      : await prisma.user.findFirst({ where: byEmail, select: { phone: true } });
    targetPhone = toIndianMobile(account?.phone);
  }

  let targetEmail = email;
  if (!targetEmail) {
    if (isEmail) {
      targetEmail = identifier;
    } else {
      // 1. Try to find user email in User table
      const user = await prisma.user.findFirst({
        where: { phone: { endsWith: storeKey } }
      });
      if (user && user.email) {
        targetEmail = user.email;
      } else {
        // 2. Try to find worker email in Worker table
        const worker = await prisma.worker.findFirst({
          where: { phone: { endsWith: storeKey } }
        });
        if (worker && worker.email) {
          targetEmail = worker.email;
        }
      }
    }
  }

  const { code: otpCode, reused } = await codeToSend(storeKey);
  // Saved before anything goes out, so the code works the moment the text
  // arrives, even while the SMS gateway is still answering us. Valid for
  // OTP_VALID_MINUTES; the SMS templates say 5 minutes too.
  await storeOtp(storeKey, otpCode);
  try {
    // SMS first, when a template is set up for this flow. A text the gateway
    // refuses (or that can't reach it) is logged and email goes out instead.
    if (localDevOtp()) {
      console.log(`[OTP][LOCAL DEV] Code for ******${storeKey.slice(-4)}: ${otpCode} (nothing sent)`);
      return { status: 'pending', sms: true };
    }
    let smsSent = false;
    let emailed = false;
    if (options.smsTemplate && targetPhone) {
      const missing = missingSmsConfig(options.smsTemplate);
      if (missing.length > 0) {
        console.warn(`[OTP] SMS not configured for ${options.smsTemplate} (missing ${missing.join(', ')}), using email`);
      } else {
        // Refused after the app was already told the code is on its way:
        // email it instead, when there is an address and it wasn't emailed.
        const emailInstead = () => {
          if (!targetEmail || emailed) return;
          sendOtpEmail(targetEmail, otpCode).catch((error) => console.error(`[OTP] Fallback email failed too: ${error.message}`));
        };
        const sms = await dispatchSms(targetPhone, options.smsTemplate, otpCode, emailInstead);
        smsSent = sms.outcome !== 'failed';
      }
    }

    // Signing in with a mobile number: the SMS is enough, email is only the
    // fallback for when it couldn't be sent.
    if (smsSent && (!isEmail || !targetEmail)) {
      return { status: 'pending', sms: true };
    }

    if (targetEmail && resendClient()) {
      try {
        await sendOtpEmail(targetEmail, otpCode);
        emailed = true;
        return { status: 'pending', email: targetEmail, sms: smsSent };
      } catch (error: any) {
        console.error(`[OTP] Resend email dispatch failed: ${error.message}`);
        // The SMS already reached the user, so the code is still usable.
        if (smsSent) {
          return { status: 'pending', sms: true };
        }
        throw new Error(NOT_SENT_MESSAGE);
      }
    } else if (smsSent) {
      // No email could be sent (email is not set up), but the SMS went out.
      return { status: 'pending', sms: true };
    } else {
      console.error(`[OTP] Nothing could be sent for ${isEmail ? 'an email address' : `******${storeKey.slice(-4)}`} (no SMS, ${targetEmail ? 'email not set up' : 'no email on file'})`);
      throw new Error(NOT_SENT_MESSAGE);
    }
  } catch (error) {
    // Nothing went out: a new code is dropped again.
    await dropUnsentOtp(storeKey, reused);
    throw error;
  }
};

export const verifyTwilioOTP = async (identifier: string, code: string): Promise<any> => {
  const isEmail = identifier.includes('@');
  const storeKey = isEmail ? identifier.toLowerCase().trim() : identifier.replace(/\D/g, '').slice(-10);
  return checkOtp(storeKey, code);
};

// Checking that someone owns a mobile number (partner sign-up): the code
// goes by SMS only, since the number is what is being checked. Stored under
// its own key, so a login code for the same number can neither stand in for
// it nor replace it.
const phoneCheckKey = (mobile: string) => `phone-check:${mobile}`;

// A code stored under `storeKey` and texted to `mobile` (a 10-digit number,
// see toIndianMobile). Throws if the SMS failed.
const sendSmsOnlyOTP = async (storeKey: string, mobile: string, template: SmsTemplateKey): Promise<void> => {
  await checkSendLimit(storeKey);
  // Same code again while the last one is still usable (see codeToSend),
  // saved before the text goes out.
  const { code: otpCode, reused } = await codeToSend(storeKey);
  await storeOtp(storeKey, otpCode);
  if (localDevOtp()) {
    console.log(`[OTP][LOCAL DEV] Code for ******${mobile.slice(-4)}: ${otpCode} (nothing sent)`);
    return;
  }
  const sms = await dispatchSms(mobile, template, otpCode);
  if (sms.outcome === 'failed') {
    // Nothing went out, so no new code to try, and no wait before resending.
    await dropUnsentOtp(storeKey, reused);
    throw sms.error;
  }
};

export const sendPhoneCheckOTP = (mobile: string, template: SmsTemplateKey): Promise<void> =>
  sendSmsOnlyOTP(phoneCheckKey(mobile), mobile, template);

export const verifyPhoneCheckOTP = (mobile: string, code: string): Promise<any> =>
  checkOtp(phoneCheckKey(mobile), code);

// Moving an account to a new mobile number (Edit Profile, in either app).
// The number is how the account signs in, so the code goes by SMS to the new
// number only, and is stored under the account and the number together: it
// cannot confirm any other change, or any other number. `account` is
// 'user:<id>' or 'worker:<id>'.
const phoneChangeKey = (account: string, mobile: string) => `phone-change:${account}:${mobile}`;

export const sendPhoneChangeOTP = async (account: string, mobile: string, template: SmsTemplateKey): Promise<void> => {
  // Per number too, whichever account asks: no texting one number over and over.
  const wait = await tooOften(`phone-change-to:${mobile}`, 5, 60 * 60 * 1000);
  if (wait !== null) throw new OtpTooSoon(wait);
  await sendSmsOnlyOTP(phoneChangeKey(account, mobile), mobile, template);
};

export const verifyPhoneChangeOTP = (account: string, mobile: string, code: string): Promise<any> =>
  checkOtp(phoneChangeKey(account, mobile), code);

// When the last code for this number was sent, in ms, or null.
export const phoneCheckOTPSentAt = async (mobile: string): Promise<number | null> => {
  const record = await prisma.otpRequest.findUnique({ where: { identifier: phoneCheckKey(mobile) } });
  return record ? record.expiresAt.getTime() - OTP_VALID_MINUTES * 60 * 1000 : null;
};
