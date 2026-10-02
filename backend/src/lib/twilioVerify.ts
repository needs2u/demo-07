import { Resend } from 'resend';
import prisma from '../prismaClient';
import { renderEmail, getLogoAttachments, paragraph, sectionTitle, bullets, callout, otpBlock } from '../utils/emailLayout';

const resend = new Resend(process.env.RESEND_API_KEY || 're_LYGA1ddE_HbFZcQ5WUNnqBQSWgPunH2jh');
const FROM_EMAIL = 'noreply@needs2u.com';

export const sendTwilioOTP = async (identifier: string, email?: string): Promise<any> => {
  const isEmail = identifier.includes('@');
  const storeKey = isEmail ? identifier.toLowerCase().trim() : identifier.replace(/\D/g, '').slice(-10);
  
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

  // Generate a random 6-digit OTP
  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
  
  // Store it (expires in 5 minutes)
  const expiresAt = Date.now() + 5 * 60 * 1000;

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

      console.log(`[OTP] Sent OTP ${otpCode} to email: ${targetEmail}`);
      // Persisted (not in-memory) so a Railway restart/redeploy between send
      // and verify can't silently drop it — see the OtpRequest model comment.
      await prisma.otpRequest.upsert({
        where: { identifier: storeKey },
        update: { otp: otpCode, expiresAt: new Date(expiresAt) },
        create: { identifier: storeKey, otp: otpCode, expiresAt: new Date(expiresAt) },
      });
      return { status: 'pending', email: targetEmail };
    } catch (error: any) {
      console.error(`[OTP] Resend email dispatch failed: ${error.message}`);
      throw new Error(`Email delivery failed: ${error.message || 'Unable to send OTP email'}`);
    }
  } else {
    throw new Error(`No email address provided or found for ${identifier}. Please provide a valid email.`);
  }
};

export const verifyTwilioOTP = async (identifier: string, code: string): Promise<any> => {
  const isEmail = identifier.includes('@');
  const storeKey = isEmail ? identifier.toLowerCase().trim() : identifier.replace(/\D/g, '').slice(-10);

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

  return { status: 'failed', message: 'Invalid OTP code. Please enter the OTP sent to your email.' };
};
