// PDFs of PG management: a tenant's ledger, the PG's cash book and a rental
// agreement. Built as HTML, printed with expo-print and handed to the share
// sheet (save, WhatsApp, email …).
import { Alert } from 'react-native';
import { N2U_LOGO_DATA_URI } from '../../../lib/printDocument';
import { sharePdf as sharePrintedPdf } from '../../../lib/sharePdf';
import { dayLabel, inr, errorText, timeLabel, authHeaders } from './pgApi';

// Names, terms and notes are typed by people: never trust them as HTML.
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const page = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, 'Segoe UI', Arial, sans-serif; color: #1e293b; margin: 28px; font-size: 12px; }
  header { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #083281; padding-bottom: 12px; margin-bottom: 16px; }
  header img { height: 38px; }
  h1 { font-size: 20px; margin: 0; color: #083281; text-align: right; }
  .sub { color: #64748b; text-align: right; margin-top: 2px; }
  .meta { display: flex; flex-wrap: wrap; gap: 6px 24px; background: #f5f7fb; border-radius: 8px; padding: 10px 12px; margin-bottom: 14px; }
  .meta div span { color: #64748b; }
  .cards { display: flex; gap: 8px; margin-bottom: 14px; }
  .card { flex: 1; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; }
  .card b { display: block; font-size: 15px; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 10px; text-transform: uppercase; color: #64748b; border-bottom: 1.5px solid #cbd5e1; padding: 6px 6px; }
  td { padding: 6px; border-bottom: 1px solid #eef2f7; vertical-align: top; }
  td.n, th.n { text-align: right; white-space: nowrap; }
  tr.open td { background: #f8fafc; font-style: italic; }
  .green { color: #15803d; } .red { color: #b91c1c; }
  .terms { white-space: pre-wrap; line-height: 1.6; font-size: 12.5px; }
  .sign { display: flex; gap: 40px; margin-top: 36px; }
  .sign div { flex: 1; border-top: 1px solid #94a3b8; padding-top: 6px; color: #475569; }
  .signs { display: flex; gap: 28px; margin-top: 28px; page-break-inside: avoid; }
  .signs > div { flex: 1; }
  .signs .box { height: 96px; border-bottom: 1px solid #94a3b8; display: flex; align-items: flex-end; }
  .signs .box svg { width: 240px; height: 96px; }
  .signs .who { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: bold; margin-bottom: 4px; }
  .signs .line { color: #475569; margin-top: 5px; }
  .signs .photo { width: 64px; height: 64px; border-radius: 6px; object-fit: cover; border: 1px solid #e2e8f0; margin-top: 8px; }
  footer { margin-top: 24px; color: #94a3b8; font-size: 10px; text-align: center; }
</style></head><body>${body}<footer>Generated with Needs2U PG Management on ${esc(dayLabel(new Date().toISOString()))}</footer></body></html>`;

const head = (heading, sub) => `<header><img src="${N2U_LOGO_DATA_URI}" /><div><h1>${esc(heading)}</h1><div class="sub">${esc(sub)}</div></div></header>`;
const meta = (pairs) => `<div class="meta">${pairs.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => `<div><span>${esc(k)}:</span> <b>${esc(v)}</b></div>`).join('')}</div>`;
const cards = (pairs) => `<div class="cards">${pairs.map(([k, v, cls]) => `<div class="card">${esc(k)}<b class="${cls || ''}">${esc(v)}</b></div>`).join('')}</div>`;

export const sharePdf = async (html, fileName) => {
  try {
    await sharePrintedPdf(html, fileName, 'Share PDF');
  } catch (e) {
    console.warn('PG PDF failed:', e?.message);
    Alert.alert('Could not make the PDF', errorText(e, 'Please try again.'));
  }
};

// A tenant's ledger (from GET …/ledger).
export const tenantLedgerHtml = (l) => {
  const t = l.tenant;
  const rows = l.entries.map((e) => `<tr><td>${esc(dayLabel(e.date))}</td><td>${esc(e.title)}${e.ref ? `<br><span style="color:#94a3b8">${esc(e.ref)}</span>` : ''}</td><td class="n">${e.debit ? esc(inr(e.debit)) : ''}</td><td class="n green">${e.credit ? esc(inr(e.credit)) : ''}</td><td class="n">${esc(inr(e.balance))}</td></tr>`).join('');
  return page(`Ledger - ${t.name}`, `
    ${head('Tenant Ledger', l.pg.title)}
    ${meta([['Tenant', t.name], ['Mobile', t.phone], ['Room', t.roomNo ? `${t.roomNo}${t.bedLabel ? ` / Bed ${t.bedLabel}` : ''}` : null], ['Joined', dayLabel(t.joinDate)], ['Left', t.exitDate ? dayLabel(t.exitDate) : null], ['Monthly rent', inr(t.rent)]])}
    ${cards([['Rent charged', inr(l.totals.rent)], ['Extra charges', inr(l.totals.charges)], ['Paid', inr(l.totals.paid), 'green'], ['From deposit', inr(l.totals.fromDeposit)], ['Balance due', inr(l.totals.balance), l.totals.balance > 0 ? 'red' : 'green']])}
    <table><thead><tr><th>Date</th><th>Particulars</th><th class="n">Debit</th><th class="n">Credit</th><th class="n">Balance</th></tr></thead><tbody>${rows || '<tr><td colspan="5">No entries yet.</td></tr>'}</tbody></table>
    <h3 style="margin-top:18px;color:#083281">Security deposit</h3>
    ${meta([['Received', `${inr(l.deposit.amount)} on ${dayLabel(l.deposit.receivedOn)}`], ['Adjusted against dues', inr(l.deposit.adjusted)], ['Refunded', l.deposit.refundedOn ? `${inr(l.deposit.refunded)} on ${dayLabel(l.deposit.refundedOn)}` : inr(l.deposit.refunded)], ['Still held', inr(l.deposit.held)]])}
  `);
};

// The PG's cash book (from GET /pg/:id/ledger).
export const cashBookHtml = (b) => {
  const rows = b.entries.map((e) => `<tr><td>${esc(dayLabel(e.date))}</td><td>${esc(e.title)}${e.ref ? `<br><span style="color:#94a3b8">${esc(e.ref)}</span>` : ''}</td><td class="n green">${e.credit ? esc(inr(e.credit)) : ''}</td><td class="n red">${e.debit ? esc(inr(e.debit)) : ''}</td><td class="n">${esc(inr(e.balance))}</td></tr>`).join('');
  return page(`Cash book - ${b.pg.title}`, `
    ${head('Cash Book', b.pg.title)}
    ${meta([['From', dayLabel(b.from)], ['To', dayLabel(b.to)], ['Location', b.pg.location]])}
    ${cards([['Opening balance', inr(b.opening)], ['Money in', inr(b.totals.moneyIn), 'green'], ['Money out', inr(b.totals.moneyOut), 'red'], ['Closing balance', inr(b.totals.closing)]])}
    ${meta([['Rent received', inr(b.totals.rentIn)], ['Charges received', inr(b.totals.chargesIn)], ['Deposits taken', inr(b.totals.depositsIn)], ['Expenses', inr(b.totals.expensesOut)], ['Deposits refunded', inr(b.totals.refundsOut)]])}
    <table><thead><tr><th>Date</th><th>Particulars</th><th class="n">In</th><th class="n">Out</th><th class="n">Balance</th></tr></thead><tbody>
      <tr class="open"><td>${esc(dayLabel(b.from))}</td><td>Opening balance</td><td></td><td></td><td class="n">${esc(inr(b.opening))}</td></tr>
      ${rows}
    </tbody></table>
  `);
};

// A drawn signature (SVG path data in a 600 x 240 box).
const signSvg = (d) => (d ? `<svg viewBox="0 0 600 240" xmlns="http://www.w3.org/2000/svg"><path d="${esc(d)}" stroke="#0f172a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>` : '');
const stamp = (iso) => (iso ? `${dayLabel(iso)}, ${timeLabel(iso)}` : '');

// A private photo (sign-in needed) as a data URI the PDF can show.
const photoDataUri = async (url) => {
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) throw new Error(`photo ${res.status}`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

// Share an agreement as a PDF, with the tenant's live photo when there is one.
export const shareAgreementPdf = async ({ pg, tenant, agreement, photoUrl }) => {
  let photo = null;
  if (photoUrl) {
    try {
      photo = await photoDataUri(photoUrl);
    } catch (e) {
      console.warn('Agreement photo not added to the PDF:', e?.message);
    }
  }
  await sharePdf(agreementHtml({ pg, tenant, agreement, photo }), `agreement-${tenant.name}`);
};

// A rental agreement (one from the agreements list, with the PG and tenant).
// `photo`: the tenant's live photo as a data URI, if any.
export const agreementHtml = ({ pg, tenant, agreement: a, photo }) => page(`Rental agreement - ${tenant.name}`, `
  ${head('Rental Agreement', pg.title)}
  ${meta([['PG', pg.title], ['Address', pg.location], ['Owner', pg.ownerName], ['Tenant', tenant.name], ['Mobile', tenant.phone], ['Room', tenant.roomNo ? `${tenant.roomNo}${tenant.bedLabel ? ` / Bed ${tenant.bedLabel}` : ''}` : null]])}
  ${cards([['Monthly rent', inr(a.rent)], ['Security deposit', inr(a.deposit)], ['Rent due on', `Day ${a.dueDay}`], ['Notice period', `${a.noticeDays} days`], ['Lock-in', a.lockInMonths ? `${a.lockInMonths} months` : 'None']])}
  ${meta([['Starts', dayLabel(a.startDate)], ['Ends', a.endDate ? dayLabel(a.endDate) : 'Until notice']])}
  <h3 style="color:#083281">Terms and conditions</h3>
  <div class="terms">${esc(a.terms)}</div>
  <div class="signs">
    <div>
      <div class="who">Owner</div>
      <div class="box">${signSvg(a.ownerSign)}</div>
      <div class="line">${pg.ownerName ? `<b>${esc(pg.ownerName)}</b>` : 'Owner'}${a.ownerSignedAt ? `<br>Signed ${esc(stamp(a.ownerSignedAt))}` : ''}</div>
    </div>
    <div>
      <div class="who">Tenant</div>
      <div class="box">${signSvg(a.tenantSign)}</div>
      <div class="line">${a.status === 'accepted'
        ? `<b>${esc(a.acceptedName)}</b><br>${a.tenantSign ? 'Signed' : 'Accepted'} in the Needs2U app${a.acceptedVia === 'in_person' ? " (on the owner's phone)" : ''} on ${esc(stamp(a.acceptedAt))}`
        : `<b>${esc(tenant.name)}</b>`}</div>
      ${photo && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo) ? `<img class="photo" src="${photo}" />` : ''}
    </div>
  </div>
`);
