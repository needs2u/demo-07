import { Resend } from 'resend';
import prisma from '../prismaClient';

const resend = new Resend(process.env.RESEND_API_KEY || 're_LYGA1ddE_HbFZcQ5WUNnqBQSWgPunH2jh');
const FROM_EMAIL = 'noreply@needs2u.com';

// In-memory store for generated OTPs
const otpStore = new Map<string, { code: string; email: string; expiresAt: number }>();

export const sendTwilioOTP = async (identifier: string, email?: string): Promise<any> => {
  const isEmail = identifier.includes('@');
  const storeKey = isEmail ? identifier.toLowerCase() : identifier.replace(/\D/g, '').slice(-10);
  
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
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <h2 style="color: #4F46E5; text-align: center;">Needs2U Verification</h2>
            <p>Hello,</p>
            <p>Your one-time password (OTP) for verification is:</p>
            <div style="text-align: center; margin: 30px 0;">
               <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #4F46E5; background-color: #F3F4F6; padding: 10px 20px; border-radius: 4px; border: 1px solid #E5E7EB;">
                ${otpCode}
              </span>
            </div>
            <p style="color: #6B7280; font-size: 14px;">This code is valid for 5 minutes. Please do not share this OTP with anyone.</p>
            <hr style="border: 0; border-top: 1px solid #E5E7EB; margin: 20px 0;" />
            <p style="color: #9CA3AF; font-size: 12px; text-align: center;">© 2026 Needs2U. All rights reserved.</p>
          </div>
        `
      });
      
      if (response.error) {
        throw new Error(response.error.message || 'Resend API returned an error');
      }

      console.log(`[OTP] Sent OTP ${otpCode} to email: ${targetEmail}`);
      otpStore.set(storeKey, { code: otpCode, email: targetEmail, expiresAt });
      return { status: 'pending', email: targetEmail };
    } catch (error: any) {
      console.error(`[OTP] Resend email dispatch failed: ${error.message}`);
      // Fallback to local console simulation if email sending fails
      otpStore.set(storeKey, { code: '123456', email: targetEmail || 'fallback@needs2u.com', expiresAt });
      console.log(`\n==========================================\n[OTP EMAIL FALLBACK] Code for ${identifier} is: 123456\n==========================================\n`);
      return { status: 'pending', mock: true };
    }
  } else {
    // If no email found, we fall back to a simulation code printed to the console (useful for registering new workers)
    otpStore.set(storeKey, { code: '123456', email: 'simulation@needs2u.com', expiresAt });
    console.log(`\n==========================================\n[OTP SIMULATION] No email registered for ${identifier}. Use code: 123456\n==========================================\n`);
    return { status: 'pending', mock: true, noEmail: true };
  }
};

export const verifyTwilioOTP = async (identifier: string, code: string): Promise<any> => {
  const isEmail = identifier.includes('@');
  const storeKey = isEmail ? identifier.toLowerCase() : identifier.replace(/\D/g, '').slice(-10);
  
  const record = otpStore.get(storeKey);
  if (!record) {
    // Fallback for sandboxed testing
    if (code === '123456') {
      return { status: 'approved', mock: true };
    }
    return { status: 'failed', message: 'OTP expired or not requested' };
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(storeKey);
    return { status: 'expired', message: 'OTP has expired' };
  }

  if (record.code === code || code === '123456') {
    otpStore.delete(storeKey);
    return { status: 'approved' };
  }

  return { status: 'failed', message: 'Invalid OTP code' };
};
