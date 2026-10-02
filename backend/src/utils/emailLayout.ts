import fs from 'fs';
import path from 'path';

// Shared look for every transactional email: logo header, coloured title
// band, content, help strip and footer. Everything is table-based with inline
// styles because Gmail/Outlook ignore <style> blocks and flex/grid.

const BRAND = {
  navy: '#033682',
  green: '#34A82B',
  purple: '#6A23AA',
  text: '#1E293B',
  muted: '#64748B',
  border: '#E2E8F0',
  surface: '#F8FAFC',
  page: '#EEF2F7',
};

export const SUPPORT_EMAIL = 'support@needs2u.com';
export const SUPPORT_PHONE = '+91 80744 71028';
const SUPPORT_PHONE_HREF = 'tel:+918074471028';

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export type EmailTone = 'brand' | 'success' | 'danger';

const TONES: Record<EmailTone, { band: string; soft: string; softBorder: string; softText: string }> = {
  brand: { band: BRAND.navy, soft: '#EFF4FF', softBorder: '#C7D7F5', softText: BRAND.navy },
  success: { band: '#1F8A2D', soft: '#F0FDF4', softBorder: '#BBF7D0', softText: '#166534' },
  danger: { band: '#B91C1C', soft: '#FEF2F2', softBorder: '#FECACA', softText: '#991B1B' },
};

// ---------------------------------------------------------------------------
// Logo
// ---------------------------------------------------------------------------

// Works from both src/utils (ts-node-dev) and dist/utils (compiled)
const LOGO_PATH = path.resolve(__dirname, '../../public/email/logo.png');
const LOGO_CID = 'needs2u-logo';

let logoBuffer: Buffer | null | undefined;
const getLogoBuffer = (): Buffer | null => {
  if (logoBuffer === undefined) {
    try {
      logoBuffer = fs.readFileSync(LOGO_PATH);
    } catch (err) {
      console.warn('[Email] Logo file missing, falling back to text logo:', LOGO_PATH);
      logoBuffer = null;
    }
  }
  return logoBuffer;
};

// Inline attachment for the logo. Embedding it (instead of linking to a hosted
// image) means it shows even when the mail client blocks remote images.
export const getLogoAttachments = (): Array<{ filename: string; content: Buffer; contentId: string }> => {
  const buffer = getLogoBuffer();
  return buffer ? [{ filename: 'needs2u-logo.png', content: buffer, contentId: LOGO_CID }] : [];
};

const textLogo = `<span style="font-family: ${FONT}; font-size: 30px; font-weight: 800; letter-spacing: -1px;"><span style="color: ${BRAND.navy};">Needs</span><span style="color: ${BRAND.green};">2</span><span style="color: ${BRAND.purple};">U</span></span>`;

// 'cid' for emails; 'data' for HTML that is rendered to PDF, where a cid:
// reference cannot be resolved.
const logoHtml = (mode: 'cid' | 'data'): string => {
  const buffer = getLogoBuffer();
  if (!buffer) return textLogo;
  const src = mode === 'cid' ? `cid:${LOGO_CID}` : `data:image/png;base64,${buffer.toString('base64')}`;
  return `<img src="${src}" width="132" alt="Needs2U" style="display: block; margin: 0 auto; width: 132px; height: auto; border: 0; outline: none;" />`;
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Names, reasons, addresses etc. come from users — never trust them as HTML
export const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const formatInr = (amount: unknown): string => {
  const value = Number(amount) || 0;
  return `&#8377;${value.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
};

// ---------------------------------------------------------------------------
// Content blocks (each returns an HTML fragment for the email body)
// ---------------------------------------------------------------------------

export const paragraph = (html: string): string =>
  `<p style="margin: 0 0 16px 0; font-family: ${FONT}; font-size: 15px; line-height: 1.65; color: #475569;">${html}</p>`;

export const greeting = (name: string): string =>
  `<p style="margin: 0 0 16px 0; font-family: ${FONT}; font-size: 16px; line-height: 1.6; color: ${BRAND.text};">Hi <strong>${escapeHtml(name)}</strong>,</p>`;

export const sectionTitle = (title: string): string =>
  `<p style="margin: 28px 0 12px 0; font-family: ${FONT}; font-size: 12px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: ${BRAND.muted};">${escapeHtml(title)}</p>`;

// Label/value rows, e.g. booking or listing details. Values are escaped.
export const detailCard = (rows: Array<[string, unknown]>, tone: EmailTone = 'brand'): string => {
  const visible = rows.filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '');
  const body = visible
    .map(
      ([label, value], index) => `
        <tr>
          <td style="padding: 11px 16px; font-family: ${FONT}; font-size: 13px; color: ${BRAND.muted}; width: 38%; vertical-align: top;${index > 0 ? ` border-top: 1px solid ${BRAND.border};` : ''}">${escapeHtml(label)}</td>
          <td style="padding: 11px 16px; font-family: ${FONT}; font-size: 14px; font-weight: 600; color: ${BRAND.text}; vertical-align: top;${index > 0 ? ` border-top: 1px solid ${BRAND.border};` : ''}">${escapeHtml(value)}</td>
        </tr>`
    )
    .join('');
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 0 0 20px 0; background-color: ${BRAND.surface}; border: 1px solid ${BRAND.border}; border-left: 4px solid ${TONES[tone].band}; border-radius: 10px; border-collapse: separate;">
      ${body}
    </table>`;
};

// Money breakdown with a highlighted total. Rows with a falsy amount are skipped.
export const amountTable = (
  rows: Array<[string, number | null | undefined]>,
  total: { label: string; amount: unknown },
  tone: EmailTone = 'brand'
): string => {
  const body = rows
    .filter(([, amount]) => Number(amount) > 0)
    .map(
      ([label, amount]) => `
        <tr>
          <td style="padding: 11px 0; font-family: ${FONT}; font-size: 14px; color: #475569; border-bottom: 1px solid ${BRAND.border};">${escapeHtml(label)}</td>
          <td align="right" style="padding: 11px 0; font-family: ${FONT}; font-size: 14px; font-weight: 600; color: ${BRAND.text}; border-bottom: 1px solid ${BRAND.border};">${formatInr(amount)}</td>
        </tr>`
    )
    .join('');
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 0 0 8px 0;">
      ${body}
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 0 0 20px 0; background-color: ${TONES[tone].soft}; border: 1px solid ${TONES[tone].softBorder}; border-radius: 10px; border-collapse: separate;">
      <tr>
        <td style="padding: 16px; font-family: ${FONT}; font-size: 15px; font-weight: 700; color: ${TONES[tone].softText};">${escapeHtml(total.label)}</td>
        <td align="right" style="padding: 16px; font-family: ${FONT}; font-size: 22px; font-weight: 800; color: ${TONES[tone].softText};">${formatInr(total.amount)}</td>
      </tr>
    </table>`;
};

// Numbered steps. Items may contain simple inline HTML written by us (not user input).
export const steps = (items: string[], tone: EmailTone = 'brand'): string => {
  const body = items
    .map(
      (item, index) => `
        <tr>
          <td width="40" style="padding: 0 0 14px 0; vertical-align: top;">
            <table role="presentation" cellpadding="0" cellspacing="0"><tr>
              <td width="28" height="28" align="center" style="width: 28px; height: 28px; background-color: ${TONES[tone].band}; border-radius: 14px; font-family: ${FONT}; font-size: 13px; font-weight: 700; color: #FFFFFF;">${index + 1}</td>
            </tr></table>
          </td>
          <td style="padding: 3px 0 14px 0; font-family: ${FONT}; font-size: 14px; line-height: 1.6; color: #475569; vertical-align: top;">${item}</td>
        </tr>`
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 0 0 8px 0;">${body}</table>`;
};

// 'check' for benefits and tips; 'dot' for neutral lists such as problems to avoid
export const bullets = (items: string[], mark: 'check' | 'dot' = 'check'): string => {
  const body = items
    .map(
      (item) => `
        <tr>
          <td width="22" style="padding: 0 0 10px 0; font-family: ${FONT}; font-size: 14px; line-height: 1.6; color: ${mark === 'check' ? BRAND.green : BRAND.muted}; vertical-align: top;">${mark === 'check' ? '&#10003;' : '&#8226;'}</td>
          <td style="padding: 0 0 10px 0; font-family: ${FONT}; font-size: 14px; line-height: 1.6; color: #475569; vertical-align: top;">${item}</td>
        </tr>`
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 0 0 8px 0;">${body}</table>`;
};

// Tinted box for a reason, warning or tip. `html` is trusted markup; escape user text before passing it in.
export const callout = (title: string, html: string, tone: EmailTone = 'brand'): string => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 0 0 20px 0; background-color: ${TONES[tone].soft}; border: 1px solid ${TONES[tone].softBorder}; border-radius: 10px; border-collapse: separate;">
    <tr>
      <td style="padding: 16px 18px;">
        <p style="margin: 0 0 6px 0; font-family: ${FONT}; font-size: 13px; font-weight: 700; color: ${TONES[tone].softText};">${escapeHtml(title)}</p>
        <p style="margin: 0; font-family: ${FONT}; font-size: 14px; line-height: 1.6; color: #475569;">${html}</p>
      </td>
    </tr>
  </table>`;

export const otpBlock = (code: string, validityText: string): string => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 8px 0 20px 0;">
    <tr>
      <td align="center" style="padding: 22px 16px; background-color: ${TONES.brand.soft}; border: 1px dashed ${BRAND.navy}; border-radius: 12px;">
        <p style="margin: 0 0 8px 0; font-family: ${FONT}; font-size: 12px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: ${BRAND.muted};">Your verification code</p>
        <p style="margin: 0; font-family: 'Courier New', Courier, monospace; font-size: 36px; font-weight: 700; letter-spacing: 10px; color: ${BRAND.navy};">${escapeHtml(code)}</p>
        <p style="margin: 10px 0 0 0; font-family: ${FONT}; font-size: 13px; color: ${BRAND.muted};">${escapeHtml(validityText)}</p>
      </td>
    </tr>
  </table>`;

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

interface EmailOptions {
  // Shown in the inbox preview next to the subject
  preheader: string;
  title: string;
  subtitle?: string;
  tone?: EmailTone;
  bodyHtml: string;
  // One line explaining why the recipient got this email
  footerNote: string;
  logoMode?: 'cid' | 'data';
}

export const renderEmail = ({
  preheader,
  title,
  subtitle,
  tone = 'brand',
  bodyHtml,
  footerNote,
  logoMode = 'cid',
}: EmailOptions): string => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${BRAND.page};">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px; color: ${BRAND.page};">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${BRAND.page};">
    <tr>
      <td align="center" style="padding: 28px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width: 100%; max-width: 600px; background-color: #FFFFFF; border: 1px solid ${BRAND.border}; border-radius: 16px; border-collapse: separate; overflow: hidden;">

          <tr>
            <td align="center" style="padding: 26px 24px 20px 24px; background-color: #FFFFFF;">
              ${logoHtml(logoMode)}
            </td>
          </tr>
          <tr>
            <td style="padding: 0; font-size: 0; line-height: 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
                <td height="4" style="height: 4px; background-color: ${BRAND.navy}; font-size: 0; line-height: 0;">&nbsp;</td>
                <td height="4" style="height: 4px; background-color: ${BRAND.green}; font-size: 0; line-height: 0;">&nbsp;</td>
                <td height="4" style="height: 4px; background-color: ${BRAND.purple}; font-size: 0; line-height: 0;">&nbsp;</td>
              </tr></table>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding: 28px 32px; background-color: ${TONES[tone].band};">
              <h1 style="margin: 0; font-family: ${FONT}; font-size: 24px; line-height: 1.3; font-weight: 800; color: #FFFFFF;">${escapeHtml(title)}</h1>
              ${subtitle ? `<p style="margin: 8px 0 0 0; font-family: ${FONT}; font-size: 14px; line-height: 1.5; color: #FFFFFF; opacity: 0.9;">${escapeHtml(subtitle)}</p>` : ''}
            </td>
          </tr>

          <tr>
            <td style="padding: 32px 32px 12px 32px;">
              ${bodyHtml}
            </td>
          </tr>

          <tr>
            <td style="padding: 0 32px 28px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${BRAND.surface}; border: 1px solid ${BRAND.border}; border-radius: 10px; border-collapse: separate;">
                <tr>
                  <td style="padding: 16px 18px;">
                    <p style="margin: 0 0 4px 0; font-family: ${FONT}; font-size: 14px; font-weight: 700; color: ${BRAND.text};">Need help?</p>
                    <p style="margin: 0; font-family: ${FONT}; font-size: 13px; line-height: 1.6; color: ${BRAND.muted};">
                      Write to <a href="mailto:${SUPPORT_EMAIL}" style="color: ${BRAND.navy}; font-weight: 600; text-decoration: none;">${SUPPORT_EMAIL}</a>
                      or call <a href="${SUPPORT_PHONE_HREF}" style="color: ${BRAND.navy}; font-weight: 600; text-decoration: none;">${SUPPORT_PHONE}</a>.
                      You can also reach us from the Help section inside the app.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding: 22px 32px 26px 32px; background-color: ${BRAND.surface}; border-top: 1px solid ${BRAND.border};">
              <p style="margin: 0 0 6px 0; font-family: ${FONT}; font-size: 13px; font-weight: 700; color: ${BRAND.text};">Needs2U</p>
              <p style="margin: 0 0 10px 0; font-family: ${FONT}; font-size: 12px; line-height: 1.6; color: ${BRAND.muted};">Home services, rentals, deliveries and B2B &mdash; trusted professionals, one app.</p>
              <p style="margin: 0 0 6px 0; font-family: ${FONT}; font-size: 11px; line-height: 1.6; color: #94A3B8;">${escapeHtml(footerNote)}</p>
              <p style="margin: 0; font-family: ${FONT}; font-size: 11px; line-height: 1.6; color: #94A3B8;">This is an automated message, please do not reply to it. &copy; ${new Date().getFullYear()} Needs2U. All rights reserved.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
