import { Resend } from 'resend';
import { generatePdfFromHtml } from './pdfGenerator';

const resend = new Resend('re_f5ipvX9c_CUxmCA6PYyn563KmLetX6ndi');
const FROM_EMAIL = 'noreply@needs2u.com';

const getLogoHtml = () => `
  <div style="text-align: center; margin-bottom: 30px;">
    <span style="font-size: 32px; font-weight: bold; letter-spacing: -1px; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;">
      <span style="color: #033682;">Needs</span><span style="color: #34A82B;">2</span><span style="color: #6A23AA;">U</span>
    </span>
  </div>
`;

export const sendInvoiceToCustomer = async (booking: any) => {
  try {
    if (!booking.user || !booking.user.email) {
      console.log('No user email found for booking', booking.id);
      return;
    }

    const { user, subcategory, totalAmount, baseAmount, gstAmount, convenienceFee, date, time, address } = booking;
    const serviceName = subcategory ? subcategory.name : 'Service';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Invoice from Needs2U</title>
      </head>
      <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f7f6; margin: 0; padding: 40px 0; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
          
          <div style="padding: 40px 40px 20px 40px;">
            ${getLogoHtml()}
            
            <h2 style="color: #1a1a1a; margin-top: 0; text-align: center; font-weight: 600;">Payment Receipt</h2>
            
            <p style="font-size: 16px; line-height: 1.6; color: #4a5568;">Hi <strong>${user.name}</strong>,</p>
            <p style="font-size: 16px; line-height: 1.6; color: #4a5568;">Thank you for choosing Needs2U! Your service has been completed successfully. Here are your invoice details:</p>
            
            <div style="background-color: #f8fafc; border-left: 4px solid #033682; padding: 20px; border-radius: 4px; margin: 30px 0;">
              <h3 style="margin-top: 0; color: #033682; font-size: 16px; text-transform: uppercase; letter-spacing: 0.5px;">Service Details</h3>
              <p style="margin: 8px 0; font-size: 15px;"><strong>Service:</strong> ${serviceName}</p>
              <p style="margin: 8px 0; font-size: 15px;"><strong>Date & Time:</strong> ${date} at ${time}</p>
              <p style="margin: 8px 0; font-size: 15px;"><strong>Address:</strong> ${address}</p>
            </div>

            <h3 style="color: #1a1a1a; border-bottom: 2px solid #edf2f7; padding-bottom: 12px; margin-top: 40px;">Payment Summary</h3>
            <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
              ${baseAmount ? `<tr><td style="padding: 12px 0; color: #4a5568; border-bottom: 1px solid #edf2f7;">Base Amount</td><td style="text-align: right; font-weight: 500; border-bottom: 1px solid #edf2f7;">₹${baseAmount}</td></tr>` : ''}
              ${((gstAmount || 0) + (convenienceFee || 0)) ? `<tr><td style="padding: 12px 0; color: #4a5568; border-bottom: 1px solid #edf2f7;">Taxes and Fees</td><td style="text-align: right; font-weight: 500; border-bottom: 1px solid #edf2f7;">₹${(gstAmount || 0) + (convenienceFee || 0)}</td></tr>` : ''}
              ${booking.insuranceFee ? `<tr><td style="padding: 12px 0; color: #4a5568; border-bottom: 1px solid #edf2f7;">Insurance Fee</td><td style="text-align: right; font-weight: 500; border-bottom: 1px solid #edf2f7;">₹${booking.insuranceFee}</td></tr>` : ''}
              ${booking.visitationFee ? `<tr><td style="padding: 12px 0; color: #4a5568; border-bottom: 1px solid #edf2f7;">Visitation Charges</td><td style="text-align: right; font-weight: 500; border-bottom: 1px solid #edf2f7;">₹${booking.visitationFee}</td></tr>` : ''}
              <tr>
                <td style="padding: 20px 0 10px 0; font-weight: bold; font-size: 18px; color: #1a1a1a;">Total Paid</td>
                <td style="text-align: right; font-weight: bold; font-size: 22px; color: #033682; padding: 20px 0 10px 0;">₹${totalAmount}</td>
              </tr>
            </table>
          </div>

          <div style="background-color: #f8fafc; padding: 30px; text-align: center; border-top: 1px solid #edf2f7;">
            <p style="margin: 0; font-size: 14px; color: #718096;">
              If you have any questions, please contact our support team.<br/>
              &copy; ${new Date().getFullYear()} Needs2U. All rights reserved.
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    const pdfBuffer = await generatePdfFromHtml(html);

    await resend.emails.send({
      from: `Needs2U <${FROM_EMAIL}>`,
      to: user.email,
      subject: `Invoice for ${serviceName} - Needs2U`,
      html,
      attachments: [
        {
          filename: `Invoice_${booking.id}.pdf`,
          content: pdfBuffer,
        }
      ]
    });
    console.log(`Invoice sent to ${user.email} for booking ${booking.id}`);
  } catch (error) {
    console.error('Failed to send invoice to customer:', error);
  }
};

export const sendEarningStatementToWorker = async (booking: any) => {
  try {
    if (!booking.worker || !booking.worker.email) {
      console.log('No worker email found for booking', booking.id);
      return;
    }

    const { worker, subcategory, totalAmount, baseAmount, gstAmount, convenienceFee, insuranceFee, date, time } = booking;
    const serviceName = subcategory ? subcategory.name : 'Service';
    
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Earning Statement - Needs2U</title>
      </head>
      <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f7f6; margin: 0; padding: 40px 0; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
          
          <div style="padding: 40px 40px 20px 40px;">
            ${getLogoHtml()}
            
            <h2 style="color: #1a1a1a; margin-top: 0; text-align: center; font-weight: 600;">Earning Statement</h2>
            
            <p style="font-size: 16px; line-height: 1.6; color: #4a5568;">Hi <strong>${worker.name}</strong>,</p>
            <p style="font-size: 16px; line-height: 1.6; color: #4a5568;">Great job! You have successfully completed a service. Here is your earning summary for this booking:</p>
            
            <div style="background-color: #f0fdf4; border-left: 4px solid #34A82B; padding: 20px; border-radius: 4px; margin: 30px 0;">
              <h3 style="margin-top: 0; color: #166534; font-size: 16px; text-transform: uppercase; letter-spacing: 0.5px;">Job Summary</h3>
              <p style="margin: 8px 0; font-size: 15px;"><strong>Service:</strong> ${serviceName}</p>
              <p style="margin: 8px 0; font-size: 15px;"><strong>Date & Time:</strong> ${date} at ${time}</p>
              
              <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
                ${baseAmount ? `<tr><td style="padding: 8px 0; color: #4a5568; border-bottom: 1px solid #bbf7d0;">Base Amount</td><td style="text-align: right; font-weight: 500; border-bottom: 1px solid #bbf7d0;">₹${baseAmount}</td></tr>` : ''}
                ${((gstAmount || 0) + (convenienceFee || 0)) ? `<tr><td style="padding: 8px 0; color: #4a5568; border-bottom: 1px solid #bbf7d0;">Taxes and Fees</td><td style="text-align: right; font-weight: 500; border-bottom: 1px solid #bbf7d0;">₹${(gstAmount || 0) + (convenienceFee || 0)}</td></tr>` : ''}
                ${insuranceFee ? `<tr><td style="padding: 8px 0; color: #4a5568; border-bottom: 1px solid #bbf7d0;">Insurance Fee</td><td style="text-align: right; font-weight: 500; border-bottom: 1px solid #bbf7d0;">₹${insuranceFee}</td></tr>` : ''}
                ${booking.visitationFee ? `<tr><td style="padding: 8px 0; color: #4a5568; border-bottom: 1px solid #bbf7d0;">Visitation Charges</td><td style="text-align: right; font-weight: 500; border-bottom: 1px solid #bbf7d0;">₹${booking.visitationFee}</td></tr>` : ''}
              </table>

              <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid #bbf7d0;">
                <span style="font-size: 16px; font-weight: 600; color: #166534;">Total Job Value:</span>
                <span style="float: right; font-size: 20px; font-weight: bold; color: #34A82B;">₹${totalAmount}</span>
              </div>
            </div>

            <p style="font-size: 15px; line-height: 1.6; color: #718096; text-align: center; margin-top: 30px;">
              The earnings for this job will be credited to your wallet/account as per the platform agreement. Keep up the excellent work!
            </p>
          </div>

          <div style="background-color: #f8fafc; padding: 30px; text-align: center; border-top: 1px solid #edf2f7;">
            <p style="margin: 0; font-size: 14px; color: #718096;">
              &copy; ${new Date().getFullYear()} Needs2U Worker Team. All rights reserved.
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    const pdfBuffer = await generatePdfFromHtml(html);

    await resend.emails.send({
      from: `Needs2U <${FROM_EMAIL}>`,
      to: worker.email,
      subject: `Earning Statement for ${serviceName} - Needs2U`,
      html,
      attachments: [
        {
          filename: `EarningStatement_${booking.id}.pdf`,
          content: pdfBuffer,
        }
      ]
    });
    console.log(`Earning statement sent to ${worker.email} for booking ${booking.id}`);
  } catch (error) {
    console.error('Failed to send earning statement to worker:', error);
  }
};

export const sendB2BVerificationEmail = async (to: string, ownerName: string, businessName: string) => {
  try {
    if (!to) {
      console.log('No email found to send B2B verification email');
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>B2B Business Verified - Needs2U</title>
      </head>
      <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f7f6; margin: 0; padding: 40px 0; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
          <div style="padding: 40px 40px 20px 40px;">
            ${getLogoHtml()}
            
            <h2 style="color: #033682; margin-top: 0; text-align: center; font-weight: bold; font-size: 24px;">Business Verification Successful ✅</h2>
            
            <p style="font-size: 16px; line-height: 1.6; color: #4a5568;">Hi <strong>${ownerName}</strong>,</p>
            <p style="font-size: 16px; line-height: 1.6; color: #4a5568;">Congratulations! We have successfully reviewed and verified your B2B listing. Your business is now live on the Needs2U B2B Marketplace.</p>
            
            <div style="background-color: #f0fdf4; border-left: 4px solid #34A82B; padding: 20px; border-radius: 8px; margin: 30px 0;">
              <h3 style="margin-top: 0; color: #166534; font-size: 16px; text-transform: uppercase; letter-spacing: 0.5px;">Listing Details</h3>
              <p style="margin: 8px 0; font-size: 15px; color: #1e293b;"><strong>Business Name:</strong> ${businessName}</p>
              <p style="margin: 8px 0; font-size: 15px; color: #1e293b;"><strong>Status:</strong> Verified & Active</p>
            </div>

            <p style="font-size: 15px; line-height: 1.6; color: #4a5568;">Buyers can now discover your products/services, view your profile catalog, and send you direct RFQ quotes or inquiries.</p>
            
            <div style="text-align: center; margin-top: 30px; margin-bottom: 20px;">
              <a href="needs2u://b2b/dashboard" style="display: inline-block; background-color: #033682; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 15px;">Go to Owner Panel</a>
            </div>
          </div>

          <div style="background-color: #f8fafc; padding: 30px; text-align: center; border-top: 1px solid #edf2f7;">
            <p style="margin: 0; font-size: 14px; color: #718096;">
              If you have any questions or would like to sponsor your listing, please contact B2B Support.<br/>
              &copy; ${new Date().getFullYear()} Needs2U B2B Team. All rights reserved.
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    await resend.emails.send({
      from: `Needs2U <${FROM_EMAIL}>`,
      to,
      subject: `B2B Business Verified: ${businessName} is Live! - Needs2U`,
      html,
    });
    console.log(`B2B verification email sent to ${to} for business ${businessName}`);
  } catch (error) {
    console.error('Failed to send B2B verification email:', error);
  }
};

export const sendRentalVerificationEmail = async (to: string, ownerName: string, propertyTitle: string) => {
  try {
    if (!to) {
      console.log('No email found to send rental verification email');
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Rental Property Verified - Needs2U</title>
      </head>
      <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f7f6; margin: 0; padding: 40px 0; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
          <div style="padding: 40px 40px 20px 40px;">
            ${getLogoHtml()}
            
            <h2 style="color: #033682; margin-top: 0; text-align: center; font-weight: bold; font-size: 24px;">Property Verification Successful ✅</h2>
            
            <p style="font-size: 16px; line-height: 1.6; color: #4a5568;">Hi <strong>${ownerName}</strong>,</p>
            <p style="font-size: 16px; line-height: 1.6; color: #4a5568;">Congratulations! We have successfully reviewed and verified your rental property listing. Your property is now live and visible to customers looking for accommodations.</p>
            
            <div style="background-color: #f0fdf4; border-left: 4px solid #34A82B; padding: 20px; border-radius: 8px; margin: 30px 0;">
              <h3 style="margin-top: 0; color: #166534; font-size: 16px; text-transform: uppercase; letter-spacing: 0.5px;">Property Details</h3>
              <p style="margin: 8px 0; font-size: 15px; color: #1e293b;"><strong>Property:</strong> ${propertyTitle}</p>
              <p style="margin: 8px 0; font-size: 15px; color: #1e293b;"><strong>Status:</strong> Verified & Live for Bookings</p>
            </div>

            <p style="font-size: 15px; line-height: 1.6; color: #4a5568;">Users browsing the Needs2U app can now view your property photos, features, rental rates, and contact you directly for bookings.</p>
            
            <div style="text-align: center; margin-top: 30px; margin-bottom: 20px;">
              <a href="needs2u://rentals/my-properties" style="display: inline-block; background-color: #033682; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 15px;">Manage My Properties</a>
            </div>
          </div>

          <div style="background-color: #f8fafc; padding: 30px; text-align: center; border-top: 1px solid #edf2f7;">
            <p style="margin: 0; font-size: 14px; color: #718096;">
              If you have any questions or need to make edits to your property listing, please access the rentals dashboard.<br/>
              &copy; ${new Date().getFullYear()} Needs2U Rentals Team. All rights reserved.
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    await resend.emails.send({
      from: `Needs2U <${FROM_EMAIL}>`,
      to,
      subject: `Property Listing Approved: ${propertyTitle} is Live! - Needs2U`,
      html,
    });
    console.log(`Rental verification email sent to ${to} for property ${propertyTitle}`);
  } catch (error) {
    console.error('Failed to send rental verification email:', error);
  }
};
