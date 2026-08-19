import { Resend } from 'resend';

// Initialize Resend with the provided API key
const resend = new Resend('re_f5ipvX9c_CUxmCA6PYyn563KmLetX6ndi');

// If the domain is not verified, Resend requires sending from onboarding@resend.dev
// For production, change this to something like 'notifications@needs2u.com'
const FROM_EMAIL = 'onboarding@resend.dev';

export const sendKycEmail = async (
  to: string, 
  status: 'Verified' | 'Rejected', 
  workerName: string, 
  reason?: string
) => {
  const subject = status === 'Verified' 
    ? 'Welcome to Needs2u! Your Partner Account is Verified ✅' 
    : 'Action Required: Update your Needs2u Partner Profile ⚠️';

  let htmlContent = '';

  if (status === 'Verified') {
    htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Inter', sans-serif; background-color: #f9fafb; padding: 20px; color: #1f2937; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
    .header { background-color: #4F46E5; padding: 30px 20px; text-align: center; color: white; }
    .header h1 { margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.5px; }
    .header span { color: #facc15; } /* Yellow accent for the '2u' part */
    .content { padding: 30px; }
    .status-badge { display: inline-block; background-color: #DEF7EC; color: #03543F; padding: 6px 12px; border-radius: 999px; font-size: 14px; font-weight: 600; margin-bottom: 20px; }
    .btn { display: inline-block; background-color: #4F46E5; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 20px; }
    .footer { text-align: center; padding: 20px; font-size: 12px; color: #6b7280; border-top: 1px solid #e5e7eb; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Needs<span>2u</span> Partner</h1>
    </div>
    <div class="content">
      <div class="status-badge">✅ KYC Verification Approved</div>
      <p>Hi <strong>${workerName}</strong>,</p>
      <p>Great news! We have successfully reviewed your profile and documents. Your KYC verification is now complete and your Partner account is fully activated.</p>
      <p>You are now ready to accept service requests and start earning on the Needs2u platform.</p>
      
      <h3 style="margin-top: 25px;">Next Steps:</h3>
      <ul style="line-height: 1.6; color: #4b5563;">
        <li>Open the Needs2u Worker App and go online.</li>
        <li>Make sure your location permissions are enabled.</li>
        <li>Accept nearby jobs and start earning!</li>
      </ul>

      <a href="needs2u-worker://home" class="btn">Open Worker App</a>
    </div>
    <div class="footer">
      © 2026 Needs2u. All rights reserved.<br>
      If you have any questions, please contact our partner support team.
    </div>
  </div>
</body>
</html>`;
  } else {
    htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Inter', sans-serif; background-color: #f9fafb; padding: 20px; color: #1f2937; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
    .header { background-color: #DC2626; padding: 30px 20px; text-align: center; color: white; }
    .header h1 { margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.5px; }
    .header span { color: #facc15; }
    .content { padding: 30px; }
    .status-badge { display: inline-block; background-color: #FDE8E8; color: #9B1C1C; padding: 6px 12px; border-radius: 999px; font-size: 14px; font-weight: 600; margin-bottom: 20px; }
    .reason-box { background-color: #f3f4f6; border-left: 4px solid #DC2626; padding: 15px; margin: 20px 0; border-radius: 4px; }
    .btn { display: inline-block; background-color: #1f2937; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 20px; }
    .footer { text-align: center; padding: 20px; font-size: 12px; color: #6b7280; border-top: 1px solid #e5e7eb; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Needs<span>2u</span> Partner</h1>
    </div>
    <div class="content">
      <div class="status-badge">⚠️ KYC Verification Incomplete</div>
      <p>Hi <strong>${workerName}</strong>,</p>
      <p>Thank you for your interest in joining Needs2u. We have reviewed your application, but unfortunately, we couldn't complete your KYC verification at this time.</p>
      
      <div class="reason-box">
        <strong>Reason for rejection:</strong><br>
        <span style="color: #4b5563; margin-top: 5px; display: inline-block;">${reason || 'Document verification failed.'}</span>
      </div>

      <p>Don't worry! You can fix this issue by re-uploading the required documents or correcting your details directly in the app.</p>

      <a href="needs2u-worker://profile/kyc" class="btn">Update KYC Documents</a>
    </div>
    <div class="footer">
      © 2026 Needs2u. All rights reserved.<br>
      If you need help, please reach out to our partner support team.
    </div>
  </div>
</body>
</html>`;
  }

  try {
    const data = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject,
      html: htmlContent,
    });
    console.log('Resend email sent successfully:', data);
    return data;
  } catch (error) {
    console.error('Error sending Resend email:', error);
    throw error;
  }
};
