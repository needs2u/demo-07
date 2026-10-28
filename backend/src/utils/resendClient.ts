import { Resend } from 'resend';

// The email API key comes from RESEND_API_KEY only. Two keys were written
// into the code itself, so anyone with the code could send email as
// Needs2U; those keys must be revoked in the Resend dashboard. Without the
// variable, emails are skipped (and logged) rather than failing the request
// that triggered them.
let client: Resend | null | undefined;
export const resendClient = (): Resend | null => {
  if (client !== undefined) return client;
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn('[Email] RESEND_API_KEY is not set; emails will not be sent.');
    client = null;
  } else {
    client = new Resend(key);
  }
  return client;
};
