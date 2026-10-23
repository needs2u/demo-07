import { Resend } from 'resend';
import prisma from '../prismaClient';
import { renderEmail, getLogoAttachments, paragraph, sectionTitle, bullets, callout, otpBlock } from '../utils/emailLayout';
import { randomInt } from 'crypto';
import { SmsTemplateKey, OTP_VALID_MINUTES } from './smsTemplates';
import { missingSmsConfig, sendTemplateSms, toIndianMobile } from './sms';

const resend = new Resend(process.env.RESEND_API_KEY || 're_LYGA1ddE_HbFZcQ5WUNnqBQSWgPunH2jh');
const FROM_EMAIL = 'noreply@needs2u.com';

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
    update: { otp: otpCode, expiresAt },
    create: { identifier: storeKey, otp: otpCode, expiresAt },
  });
};

// Checks a code against the one stored for `storeKey`. A right code is used up.
const checkOtp = async (storeKey: string, code: string): Promise<any> => {
  const record = await prisma.otpRequest.findUnique({ where: { identifier: storeKey } });
  if (!record) {
    return { status: 'failed', message: 'OTP expired or not requested. Please request a new OTP.' };
  }

  if (Date.now() > record.expiresAt.getTime()) {
    await prisma.otpRequest.delete({ where: { identifier: storeKey } }).catch(() => {});
    return { status: 'expired', message: 'OTP has expired. Please request a new OTP.' };
  }

  if (String(record.otp).trim() === String(code).trim()) {
    await prisma.otpRequest.delete({ where: { identifier: storeKey } }).catch(() => {});
    return { status: 'approved' };
  }

  return { status: 'failed', message: 'Invalid OTP code. Please check the code and try again.' };
};

// Sends a one-time code by SMS (DLT template, when Sands SMS is configured)
// and by email (when an email is known). Succeeds if either one went out.
// The name is historical: delivery has never gone through Twilio.
export const sendTwilioOTP = async (identifier: string, email?: string, options: OtpDeliveryOptions = {}): Promise<any> => {
  const isEmail = identifier.includes('@');
  const storeKey = isEmail ? identifier.toLowerCase().trim() : identifier.replace(/\D/g, '').slice(-10);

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

  // Random 6-digit OTP (crypto, not Math.random)
  const otpCode = randomInt(100000, 1000000).toString();

  // Valid for OTP_VALID_MINUTES — the SMS templates say 5 minutes too.
  const saveOtp = () => storeOtp(storeKey, otpCode);

  // SMS first, when a template is set up for this flow. A failed SMS is
  // logged and email goes out instead.
  let smsSent = false;
  if (options.smsTemplate && targetPhone) {
    const missing = missingSmsConfig(options.smsTemplate);
    if (missing.length > 0) {
      console.warn(`[OTP] SMS not configured for ${options.smsTemplate} (missing ${missing.join(', ')}), using email`);
    } else {
      try {
        await sendTemplateSms(targetPhone, options.smsTemplate, [otpCode]);
        smsSent = true;
      } catch (error: any) {
        console.error(`[OTP] SMS dispatch failed: ${error.message}`);
      }
    }
  }

  // Signing in with a mobile number: the SMS is enough, email is only the
  // fallback for when it couldn't be sent.
  if (smsSent && (!isEmail || !targetEmail)) {
    await saveOtp();
    return { status: 'pending', sms: true };
  }

  if (targetEmail) {
    try {
      const response = await resend.emails.send({
        from: `Needs2U <${FROM_EMAIL}>`,
        to: targetEmail,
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

      console.log(`[OTP] Sent OTP to email: ${targetEmail}`);
      await saveOtp();
      return { status: 'pending', email: targetEmail, sms: smsSent };
    } catch (error: any) {
      console.error(`[OTP] Resend email dispatch failed: ${error.message}`);
      // The SMS already reached the user, so the code is still usable.
      if (smsSent) {
        await saveOtp();
        return { status: 'pending', sms: true };
      }
      throw new Error(`Email delivery failed: ${error.message || 'Unable to send OTP email'}`);
    }
  } else {
    throw new Error(`No email address provided or found for ${identifier}. Please provide a valid email.`);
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

// `mobile` is a 10-digit number (toIndianMobile). Throws if the SMS failed.
export const sendPhoneCheckOTP = async (mobile: string, template: SmsTemplateKey): Promise<void> => {
  const otpCode = randomInt(100000, 1000000).toString();
  await storeOtp(phoneCheckKey(mobile), otpCode);
  try {
    await sendTemplateSms(mobile, template, [otpCode]);
  } catch (error) {
    // Nothing went out, so no code to try, and no wait before resending.
    await prisma.otpRequest.delete({ where: { identifier: phoneCheckKey(mobile) } }).catch(() => {});
    throw error;
  }
};

export const verifyPhoneCheckOTP = (mobile: string, code: string): Promise<any> =>
  checkOtp(phoneCheckKey(mobile), code);

// When the last code for this number was sent, in ms, or null.
export const phoneCheckOTPSentAt = async (mobile: string): Promise<number | null> => {
  const record = await prisma.otpRequest.findUnique({ where: { identifier: phoneCheckKey(mobile) } });
  return record ? record.expiresAt.getTime() - OTP_VALID_MINUTES * 60 * 1000 : null;
};
