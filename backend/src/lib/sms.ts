import { SMS_TEMPLATES, SmsTemplateKey, renderSmsTemplate } from './smsTemplates';

// Sends a DLT-registered SMS template through Sands Bulk SMS
// (sandsbulksms.com → Settings → API): POST /api/message/bulkmessage with
// the full message text (and its DLT template ID, when one is set).
//
// Configuration (env variables on the backend server — never in code):
//   SANDS_SMS_API_KEY            — Sands API key (turns SMS on)
//   SMS_SENDER_ID                — DLT-approved sender ID, e.g. NEEDSU
//   SMS_TEMPLATE_CUSTOMER_LOGIN  — optional DLT template ID of each
//   SMS_TEMPLATE_CUSTOMER_SIGNUP   template in smsTemplates.ts. Our DLT
//   SMS_TEMPLATE_PARTNER_LOGIN     agent keeps these empty: Sands then
//   SMS_TEMPLATE_PARTNER_SIGNUP    matches the message text to the
//   SMS_TEMPLATE_CHANGE_PASSWORD   registered template itself.
//
// Without the API key and sender ID nothing is sent and callers fall back
// to email, so the apps keep working while DLT is being set up.
//
// Troubleshooting an OTP that never arrives:
//   A "[SMS] … sent … (campaign <id>)" log only means Sands accepted the
//   request; delivery is decided later by the operator's DLT scrubbing.
//   Look the campaign ID up in Sands → Detail Campaign Report. A status
//   stuck at "Submitted" (no DLR) means the operator held or dropped it:
//   check that the text matches the registered wording exactly (and any
//   SMS_TEMPLATE_* value is that template's DLT ID), that it is approved and linked to the
//   SMS_SENDER_ID header, and ask Sands whether the route needs our DLT
//   entity (PE) ID. A wrong key, sender or field is rejected here instead
//   (isError: true) and the OTP goes by email.

const SANDS_SEND_URL = 'https://api.sandssolutions.in/api/message/bulkmessage';

// Names of the env variables still missing (empty when SMS is set up). The
// template IDs are optional, so they are never reported missing.
export const missingSmsConfig = (_key: SmsTemplateKey): string[] =>
  ['SANDS_SMS_API_KEY', 'SMS_SENDER_ID'].filter((name) => !process.env[name]);

export const isSmsConfigured = (key: SmsTemplateKey): boolean => missingSmsConfig(key).length === 0;

// 10-digit Indian mobile number from any input ("+91 98765-43210" etc.), or
// null when it isn't one.
export const toIndianMobile = (input: string | null | undefined): string | null => {
  const digits = String(input || '').replace(/\D/g, '').slice(-10);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
};

// Sands answered and refused the text (wrong key, sender, wording...), as
// opposed to a slow or failed connection, where it may still go out.
// `uncertain`: Sands answered with a fault of its own (an HTTP 5xx, or its
// "Internal server error" message) rather than refusing this text. It often
// sends the SMS anyway in that case, so the code must not be thrown away.
export class SmsRejectedError extends Error {
  constructor(message: string, public uncertain = false) {
    super(message);
  }
}

const GATEWAY_FAULT = /internal server error|server error|service unavailable|bad gateway|gateway time-?out|timed? ?out|temporar|try again/i;

// How long one request to Sands may take before we give up on it. Sands
// often takes 10-15 seconds to answer although the text goes out at once,
// and cutting the request off at 15 seconds made OTPs that were on their way
// look failed. Callers don't wait this long (see dispatchSms in
// twilioVerify.ts); this only bounds the request itself.
const SANDS_TIMEOUT_MS = 60_000;

export const sendTemplateSms = async (phone: string, key: SmsTemplateKey, values: string[]): Promise<void> => {
  const mobile = toIndianMobile(phone);
  if (!mobile) throw new Error('Not a valid Indian mobile number');
  const apikey = process.env.SANDS_SMS_API_KEY;
  const senderid = process.env.SMS_SENDER_ID;
  const templateid = (process.env[SMS_TEMPLATES[key].templateIdEnv] || '').trim();
  if (!apikey || !senderid) throw new Error(`SMS is not configured for ${key}`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SANDS_TIMEOUT_MS);
  try {
    const response = await fetch(SANDS_SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        apikey,
        senderid,
        // The registered wording with the values filled in — must match
        // the DLT template exactly.
        message: renderSmsTemplate(key, values),
        // 10 digits; Sands adds the 91 country code (shows as 91XXXXXXXXXX
        // in the campaign report).
        numbers: mobile,
        coding: 1,
        templateid,
        isSchedule: false,
      }),
      signal: controller.signal,
    });
    const data: any = await response.json().catch(() => ({}));
    // isError: false means accepted for sending, not delivered — see the
    // troubleshooting note at the top of this file.
    if (!response.ok || data?.isError !== false) {
      const message = data?.errorMessage || `Sands SMS responded ${response.status}`;
      throw new SmsRejectedError(message, response.status >= 500 || GATEWAY_FAULT.test(message));
    }
    // Logged without the code itself.
    console.log(`[SMS] ${key} sent to ******${mobile.slice(-4)} (campaign ${data?.campaignId ?? '—'})`);
  } finally {
    clearTimeout(timer);
  }
};
