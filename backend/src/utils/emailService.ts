import { Resend } from 'resend';
import { resendClient } from './resendClient';
import { generatePdfFromHtml } from './pdfGenerator';
import { ADVANCE_PAID, withPayAfterService } from '../lib/advancePayment';
import {
  renderEmail,
  getLogoAttachments,
  greeting,
  paragraph,
  sectionTitle,
  detailCard,
  amountTable,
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
const FROM_EMAIL = 'noreply@needs2u.com';

// Short, readable reference for a booking's UUID
const bookingRef = (id: unknown) => String(id || '').slice(0, 8).toUpperCase();

export const sendInvoiceToCustomer = async (booking: any) => {
  try {
    if (!booking.user || !booking.user.email) {
      console.log('No user email found for booking', booking.id);
      return;
    }

    const { user, subcategory, totalAmount, baseAmount, gstAmount, convenienceFee, date, time, address } = booking;
    const serviceName = subcategory ? subcategory.name : 'Service';
    // Cash on Delivery with an advance paid online: what was paid when.
    const advance = booking.paymentStatus === ADVANCE_PAID ? Number(booking.advanceAmount || 0) : 0;
    const [{ payAfterService }] = await withPayAfterService([booking]);
    const money = (n: number) => `Rs. ${(Math.round(n * 100) / 100).toFixed(2)}`;

    const bodyHtml = [
      greeting(user.name),
      paragraph(
        'Thank you for choosing Needs2U! Your service has been completed successfully. Here is your payment receipt for this booking.'
      ),
      sectionTitle('Service details'),
      detailCard([
        ['Booking ID', bookingRef(booking.id)],
        ['Service', serviceName],
        ['Details', booking.subServicePreference],
        ['Date & time', `${date} at ${time}`],
        ['Address', address],
        ['Service partner', booking.worker?.name],
        ['Payment method', booking.paymentMethod],
        ['Advance paid online', advance > 0 ? money(advance) : null],
        ['Paid after the service', advance > 0 ? money(payAfterService) : null],
      ]),
      sectionTitle('Payment summary'),
      amountTable(
        [
          ['Base Amount', baseAmount],
          ['Taxes and Fees', (gstAmount || 0) + (convenienceFee || 0)],
          ['Insurance Fee', booking.insuranceFee],
          ['Visitation Charges', booking.visitationFee],
          // The charge for the payment method used (admin: Settings > Payments).
          [String(booking.paymentMethod || '').toUpperCase() === 'COD' ? 'Cash on Delivery Fee' : 'Payment Charges', (booking.codFee || 0) + (booking.paymentFee || 0)],
        ],
        { label: 'Total Paid', amount: totalAmount }
      ),
      paragraph('A PDF copy of this receipt is attached to this email for your records.'),
      sectionTitle('What next?'),
      bullets([
        '<strong>Rate your experience</strong> in the app. Your feedback helps us keep service quality high.',
        '<strong>Need it again?</strong> You can book the same service any time from the Needs2U app.',
        '<strong>Something not right?</strong> Raise a ticket from Help in the app and our team will look into it.',
      ]),
    ].join('');

    const emailOptions = {
      preheader: `Your receipt for ${serviceName}. Total paid: Rs. ${totalAmount}.`,
      title: 'Payment Receipt',
      subtitle: `${serviceName} completed`,
      footerNote: 'You are receiving this email because you booked a service on Needs2U.',
      bodyHtml,
    };
    const html = renderEmail(emailOptions);
    // The PDF renderer cannot resolve the inline (cid:) logo, so embed it as data instead
    const pdfBuffer = await generatePdfFromHtml(renderEmail({ ...emailOptions, logoMode: 'data' }));

    await resend.emails.send({
      from: `Needs2U <${FROM_EMAIL}>`,
      to: user.email,
      subject: `Invoice for ${serviceName} - Needs2U`,
      html,
      attachments: [
        {
          filename: `Invoice_${booking.id}.pdf`,
          content: pdfBuffer,
        },
        ...getLogoAttachments(),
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

    const bodyHtml = [
      greeting(worker.name),
      paragraph('Great job! You have successfully completed a service. Here is your earning summary for this booking.'),
      sectionTitle('Job summary'),
      detailCard(
        [
          ['Booking ID', bookingRef(booking.id)],
          ['Service', serviceName],
          ['Details', booking.subServicePreference],
          ['Date & time', `${date} at ${time}`],
        ],
        'success'
      ),
      sectionTitle('Breakdown'),
      amountTable(
        [
          ['Base Amount', baseAmount],
          ['Taxes and Fees', (gstAmount || 0) + (convenienceFee || 0)],
          ['Insurance Fee', insuranceFee],
          ['Visitation Charges', booking.visitationFee],
        ],
        { label: 'Total Job Value', amount: totalAmount },
        'success'
      ),
      paragraph(
        'The earnings for this job will be credited to your wallet/account as per the platform agreement. A PDF copy of this statement is attached for your records.'
      ),
      sectionTitle('Keep the momentum going'),
      bullets([
        'Check the <strong>Earnings</strong> section of the Partner app for your running totals and payouts.',
        'Stay online during busy hours to be offered more jobs.',
        'On-time arrivals and good customer ratings help you get more work.',
      ]),
      paragraph('Keep up the excellent work!'),
    ].join('');

    const emailOptions = {
      preheader: `Earning statement for ${serviceName}. Total job value: Rs. ${totalAmount}.`,
      title: 'Earning Statement',
      subtitle: 'Job completed. Well done!',
      tone: 'success' as const,
      footerNote: 'You are receiving this email because you completed a job as a Needs2U service partner.',
      bodyHtml,
    };
    const html = renderEmail(emailOptions);
    // The PDF renderer cannot resolve the inline (cid:) logo, so embed it as data instead
    const pdfBuffer = await generatePdfFromHtml(renderEmail({ ...emailOptions, logoMode: 'data' }));

    await resend.emails.send({
      from: `Needs2U <${FROM_EMAIL}>`,
      to: worker.email,
      subject: `Earning Statement for ${serviceName} - Needs2U`,
      html,
      attachments: [
        {
          filename: `EarningStatement_${booking.id}.pdf`,
          content: pdfBuffer,
        },
        ...getLogoAttachments(),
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

    const html = renderEmail({
      preheader: `${businessName} is verified and now live on the Needs2U B2B Marketplace.`,
      title: 'Your business is live',
      subtitle: 'Business verification successful',
      tone: 'success',
      footerNote: 'You are receiving this email because you listed a business on the Needs2U B2B Marketplace.',
      bodyHtml: [
        greeting(ownerName),
        paragraph(
          'Congratulations! We have reviewed and verified your B2B listing. Your business is now live on the Needs2U B2B Marketplace.'
        ),
        sectionTitle('Listing details'),
        detailCard(
          [
            ['Business name', businessName],
            ['Status', 'Verified & Active'],
          ],
          'success'
        ),
        sectionTitle('What buyers can do now'),
        bullets([
          'Discover your business when they search the B2B Marketplace.',
          'View your profile and your catalog of products and services.',
          'Send you quote requests and enquiries, and chat with you directly.',
        ]),
        sectionTitle('Get more enquiries'),
        steps(
          [
            'Complete your profile with clear photos and a full list of what you offer.',
            'Reply to quote requests and chats quickly. Fast replies win more orders.',
            'Keep your contact details and location up to date.',
          ],
          'success'
        ),
        callout(
          'Manage your listing',
          'Open the <strong>Needs2U</strong> app, go to <strong>B2B</strong>, then <strong>My Businesses</strong> to edit your listing, and check your quotes and chats.'
        ),
        paragraph('If you would like to sponsor your listing for extra visibility, please contact B2B Support.'),
      ].join(''),
    });

    await resend.emails.send({
      from: `Needs2U <${FROM_EMAIL}>`,
      to,
      subject: `B2B Business Verified: ${businessName} is Live! - Needs2U`,
      html,
      attachments: getLogoAttachments(),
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

    const html = renderEmail({
      preheader: `${propertyTitle} is approved and now visible to people looking for a place.`,
      title: 'Your property is live',
      subtitle: 'Property verification successful',
      tone: 'success',
      footerNote: 'You are receiving this email because you listed a property on Needs2U Rentals.',
      bodyHtml: [
        greeting(ownerName),
        paragraph(
          'Congratulations! We have reviewed and verified your rental property listing. It is now live and visible to customers looking for accommodation.'
        ),
        sectionTitle('Property details'),
        detailCard(
          [
            ['Property', propertyTitle],
            ['Status', 'Verified & Live'],
          ],
          'success'
        ),
        sectionTitle('What happens now'),
        bullets([
          'People browsing Needs2U Rentals can find your property in search.',
          'They can view your photos, features and rental rates.',
          'Interested people can contact you, chat with you and schedule a visit.',
        ]),
        sectionTitle('Tips to rent it out faster'),
        steps(
          [
            'Add clear, well-lit photos of every room.',
            'Keep the rent, deposit and availability up to date.',
            'Respond to enquiries and visit requests promptly.',
          ],
          'success'
        ),
        callout(
          'Manage your listing',
          `Open the <strong>Needs2U</strong> app, go to <strong>Rentals</strong>, then <strong>My Properties</strong> to edit <strong>${escapeHtml(propertyTitle)}</strong> or update its availability.`
        ),
      ].join(''),
    });

    await resend.emails.send({
      from: `Needs2U <${FROM_EMAIL}>`,
      to,
      subject: `Property Listing Approved: ${propertyTitle} is Live! - Needs2U`,
      html,
      attachments: getLogoAttachments(),
    });
    console.log(`Rental verification email sent to ${to} for property ${propertyTitle}`);
  } catch (error) {
    console.error('Failed to send rental verification email:', error);
  }
};
