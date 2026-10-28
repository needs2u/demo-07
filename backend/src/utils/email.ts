import { Resend } from 'resend';
import { resendClient } from './resendClient';
import {
  renderEmail,
  getLogoAttachments,
  greeting,
  paragraph,
  sectionTitle,
  steps,
  bullets,
  callout,
  escapeHtml,
} from './emailLayout';

// The key comes from RESEND_API_KEY (see utils/resendClient.ts); it used to
// be written here. Every send below is inside a try/catch, so without the
// key an email is skipped with a logged error.
const resend = {
  emails: {
    send: (payload: Parameters<Resend['emails']['send']>[0]) => {
      const client = resendClient();
      if (!client) throw new Error('Email is not set up on the server (RESEND_API_KEY is missing).');
      return client.emails.send(payload);
    },
  },
};

// If the domain is not verified, Resend requires sending from onboarding@resend.dev
// For production, change this to something like 'notifications@needs2u.com'
const FROM_EMAIL = 'onboarding@resend.dev';

const PARTNER_FOOTER_NOTE = 'You are receiving this email because you registered as a service partner on Needs2U.';

const kycVerifiedHtml = (workerName: string) =>
  renderEmail({
    preheader: 'Your KYC is approved. Go online in the Needs2U Partner app and start accepting jobs.',
    title: "You're verified!",
    subtitle: 'Your Needs2U Partner account is now active',
    tone: 'success',
    footerNote: PARTNER_FOOTER_NOTE,
    bodyHtml: [
      greeting(workerName),
      paragraph(
        'Great news! We have reviewed your profile and documents, and your KYC verification is complete. Your Partner account is fully activated and you can start accepting service requests right away.'
      ),
      sectionTitle('What you can do now'),
      bullets([
        'Receive job requests near you for the services you registered.',
        'Accept jobs, navigate to the customer and complete the work from the app.',
        'Track every completed job and your earnings in the Earnings section.',
      ]),
      sectionTitle('Get started in 3 steps'),
      steps(
        [
          'Open the <strong>Needs2U Partner</strong> app and switch yourself <strong>Online</strong>.',
          'Keep <strong>location</strong> and <strong>notifications</strong> turned on so nearby jobs reach you instantly.',
          'Accept a job, ask the customer for the start OTP when you arrive, and complete the service.',
        ],
        'success'
      ),
      sectionTitle('Tips to earn more'),
      bullets([
        'Stay online during busy hours so you are offered more jobs.',
        'Arrive on time and upload clear before and after photos of your work.',
        'Keep your services and bank details up to date so payouts are not delayed.',
      ]),
      paragraph('Welcome to the Needs2U partner community. We are glad to have you with us!'),
    ].join(''),
  });

const kycRejectedHtml = (workerName: string, reason?: string) =>
  renderEmail({
    preheader: 'We could not complete your KYC verification. See the reason and how to fix it.',
    title: 'Action needed on your KYC',
    subtitle: 'We could not verify your documents yet',
    tone: 'danger',
    footerNote: PARTNER_FOOTER_NOTE,
    bodyHtml: [
      greeting(workerName),
      paragraph(
        'Thank you for your interest in joining Needs2U. We reviewed your application, but we could not complete your KYC verification this time.'
      ),
      callout('Reason for rejection', escapeHtml(reason || 'Document verification failed.'), 'danger'),
      paragraph(
        "Don't worry &mdash; this is easy to fix, and you do not need to register again. Correct the issue below and resubmit."
      ),
      sectionTitle('How to fix it'),
      steps(
        [
          'Open the <strong>Needs2U Partner</strong> app and go to your <strong>Profile</strong>, then <strong>KYC</strong>.',
          'Re-upload the required documents, or correct the details that were flagged above.',
          'Submit again. Our team will review it and email you the result.',
        ],
        'danger'
      ),
      sectionTitle('Common reasons documents are not accepted'),
      bullets([
        'The photo is blurry, cropped, too dark or has glare on it.',
        'The name or number on the document does not match your profile.',
        'Only one side of the document was uploaded.',
        'The document has expired or is not one of the accepted ID types.',
      ], 'dot'),
    ].join(''),
  });

export const sendKycEmail = async (
  to: string,
  status: 'Verified' | 'Rejected',
  workerName: string,
  reason?: string
) => {
  const subject = status === 'Verified'
    ? 'Welcome to Needs2u! Your Partner Account is Verified ✅'
    : 'Action Required: Update your Needs2u Partner Profile ⚠️';

  const htmlContent = status === 'Verified' ? kycVerifiedHtml(workerName) : kycRejectedHtml(workerName, reason);

  try {
    const data = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject,
      html: htmlContent,
      attachments: getLogoAttachments(),
    });
    console.log('Resend email sent successfully:', data);
    return data;
  } catch (error) {
    console.error('Error sending Resend email:', error);
    throw error;
  }
};
