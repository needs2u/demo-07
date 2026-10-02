// Shared layout for the printable PDF documents (customer invoice, partner
// earnings statement). Screens work out the figures and hand them over as
// ready-formatted strings; this file only decides how the page looks.
//
// The same file lives in customerapp, workerapp and admin1 — keep them in sync.

// Embedded so the logo prints without a network request (expo-print and the
// admin's blank print window cannot resolve bundled asset paths).
export const N2U_LOGO_DATA_URI = 'data:image/png;base64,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';

const SUPPORT_EMAIL = 'support@needs2u.com';
const SUPPORT_PHONE = '+91 80744 71028';

export type PrintTone = 'invoice' | 'statement';

const TONES: Record<PrintTone, { accent: string; soft: string; softBorder: string }> = {
  invoice: { accent: '#033682', soft: '#EFF4FF', softBorder: '#C7D7F5' },
  statement: { accent: '#1F8A2D', soft: '#F0FDF4', softBorder: '#BBF7D0' },
};

export interface PrintRow {
  label: string;
  // Already formatted, e.g. "₹1,249.00" or "- ₹180.00"
  amount: string;
  // 'minor' = smaller supporting line; 'deduction' = shown in red
  kind?: 'normal' | 'minor' | 'deduction';
}

export interface PrintTrackingPoint {
  label: string;
  address: string;
  time: string;
}

export interface PrintDocument {
  tone: PrintTone;
  // Browser/PDF title
  pageTitle: string;
  // Big heading on the right of the header, e.g. "Tax Invoice"
  heading: string;
  // Line under the heading, e.g. "#3F9A1C27"
  reference: string;
  // Label/value facts shown in the grey box under the header
  meta: Array<[string, string | null | undefined]>;
  // Optional name cards, e.g. Billed To / Service Partner
  parties?: Array<{ label: string; name: string; detail?: string }>;
  tracking?: { mapUrl: string; start: PrintTrackingPoint; end: PrintTrackingPoint } | null;
  rowsTitle: string;
  rows: PrintRow[];
  total: { label: string; amount: string };
  // Highlighted message under the total, e.g. cash settlement instructions
  note?: { text: string; tone: 'positive' | 'negative' } | null;
  closingLine: string;
}

// Names and addresses come from users — never trust them as HTML
const esc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const renderPrintDocument = (doc: PrintDocument): string => {
  const tone = TONES[doc.tone];

  const metaHtml = doc.meta
    .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '')
    .map(([label, value]) => `<div class="meta-item"><span class="label">${esc(label)}</span><span class="value">${esc(value)}</span></div>`)
    .join('');

  const partiesHtml = doc.parties && doc.parties.length > 0
    ? `<div class="parties">${doc.parties
        .map(
          (party) => `
          <div class="party">
            <span class="label">${esc(party.label)}</span>
            <span class="party-name">${esc(party.name)}</span>
            ${party.detail ? `<span class="party-detail">${esc(party.detail)}</span>` : ''}
          </div>`
        )
        .join('')}</div>`
    : '';

  const trackingHtml = doc.tracking
    ? `
      <div class="section-title">Trip Details</div>
      <div class="tracking">
        <img class="map" src="${esc(doc.tracking.mapUrl)}" onerror="this.style.display='none'" />
        <div class="track-points">
          <div class="track-point">
            <span class="label">${esc(doc.tracking.start.label)}</span>
            <span class="track-address">${esc(doc.tracking.start.address)}</span>
            <span class="track-time">${esc(doc.tracking.start.time)}</span>
          </div>
          <div class="track-point right">
            <span class="label">${esc(doc.tracking.end.label)}</span>
            <span class="track-address">${esc(doc.tracking.end.address)}</span>
            <span class="track-time">${esc(doc.tracking.end.time)}</span>
          </div>
        </div>
      </div>`
    : '';

  const rowsHtml = doc.rows
    .map(
      (row) => `
        <tr class="${row.kind || 'normal'}">
          <td>${esc(row.label)}</td>
          <td class="amount">${esc(row.amount)}</td>
        </tr>`
    )
    .join('');

  const noteHtml = doc.note
    ? `<div class="note ${doc.note.tone}">${esc(doc.note.text)}</div>`
    : '';

  return `
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
        <title>${esc(doc.pageTitle)}</title>
        <style>
          * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          body { margin: 0; padding: 24px; background: #FFFFFF; color: #1E293B; font-size: 13px; line-height: 1.5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
          .sheet { max-width: 760px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 14px; overflow: hidden; }
          .head { display: flex; justify-content: space-between; align-items: center; padding: 20px 26px; }
          .head img { width: 104px; height: auto; display: block; }
          .heading { text-align: right; }
          .heading h1 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; color: ${tone.accent}; }
          .heading p { margin: 4px 0 0 0; font-size: 12px; font-weight: 600; color: #64748B; }
          .strip { display: flex; height: 4px; }
          .strip span { flex: 1; }
          .content { padding: 22px 26px 24px 26px; }
          .label { display: block; font-size: 10px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: #64748B; margin-bottom: 3px; }
          .meta { display: flex; flex-wrap: wrap; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 6px 4px; margin-bottom: 16px; }
          .meta-item { width: 50%; padding: 8px 12px; }
          .value { display: block; font-size: 13px; font-weight: 600; color: #1E293B; }
          .parties { display: flex; margin: 0 -7px 16px -7px; }
          .party { flex: 1; margin: 0 7px; border: 1px solid #E2E8F0; border-left: 4px solid ${tone.accent}; border-radius: 10px; padding: 12px 14px; }
          .party-name { display: block; font-size: 14px; font-weight: 700; color: #1E293B; }
          .party-detail { display: block; margin-top: 3px; font-size: 12px; color: #64748B; }
          .section-title { margin: 20px 0 10px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #64748B; }
          .tracking { border: 1px solid #E2E8F0; border-radius: 10px; overflow: hidden; }
          .map { display: block; width: 100%; height: 150px; object-fit: cover; }
          .track-points { display: flex; justify-content: space-between; background: #F8FAFC; padding: 12px 14px; }
          .track-point { width: 48%; }
          .track-point.right { text-align: right; }
          .track-address { display: block; font-size: 12px; font-weight: 600; color: #1E293B; }
          .track-time { display: block; margin-top: 2px; font-size: 11px; color: #64748B; }
          table.rows { width: 100%; border-collapse: collapse; }
          table.rows th { background: #F1F5F9; padding: 10px 12px; text-align: left; font-size: 10px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: #64748B; }
          table.rows th.amount, table.rows td.amount { text-align: right; white-space: nowrap; }
          table.rows td { padding: 11px 12px; border-bottom: 1px solid #E2E8F0; font-size: 13px; }
          table.rows td.amount { font-weight: 600; }
          table.rows tr.minor td { padding: 7px 12px; font-size: 12px; color: #64748B; }
          table.rows tr.deduction td.amount { color: #DC2626; }
          .total { display: flex; justify-content: space-between; align-items: center; margin-top: 14px; padding: 14px 16px; background: ${tone.soft}; border: 1px solid ${tone.softBorder}; border-radius: 10px; color: ${tone.accent}; font-size: 15px; font-weight: 800; }
          .total .total-amount { font-size: 21px; }
          .note { margin-top: 14px; padding: 13px 16px; border-radius: 10px; text-align: center; font-size: 13px; font-weight: 700; }
          .note.positive { background: #ECFDF5; border: 1px solid #A7F3D0; color: #047857; }
          .note.negative { background: #FEF2F2; border: 1px solid #FECACA; color: #B91C1C; }
          .foot { padding: 16px 26px 18px 26px; background: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 11px; line-height: 1.7; color: #64748B; }
          .foot strong { color: #1E293B; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="sheet">
          <div class="head">
            <img src="${N2U_LOGO_DATA_URI}" alt="Needs2U" />
            <div class="heading">
              <h1>${esc(doc.heading)}</h1>
              <p>${esc(doc.reference)}</p>
            </div>
          </div>
          <div class="strip"><span style="background: #033682;"></span><span style="background: #34A82B;"></span><span style="background: #6A23AA;"></span></div>

          <div class="content">
            <div class="meta">${metaHtml}</div>
            ${partiesHtml}
            ${trackingHtml}

            <div class="section-title">${esc(doc.rowsTitle)}</div>
            <table class="rows">
              <tr><th>Description</th><th class="amount">Amount</th></tr>
              ${rowsHtml}
            </table>

            <div class="total">
              <span>${esc(doc.total.label)}</span>
              <span class="total-amount">${esc(doc.total.amount)}</span>
            </div>
            ${noteHtml}
          </div>

          <div class="foot">
            <strong>${esc(doc.closingLine)}</strong><br/>
            Questions? Write to ${SUPPORT_EMAIL} or call ${SUPPORT_PHONE}.<br/>
            This is a computer-generated document and does not require a signature.
          </div>
        </div>
      </body>
    </html>
  `;
};
