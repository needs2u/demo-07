import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { unzipSync, strFromU8 } from 'fflate';
import prisma from '../prismaClient';
import {
  B2BPlanFeatures, featureKeyFor, forgetEntitlements, isKnownFeature, limitHintFor, limitLabelFor, noPackagePlan, parseFeatures, planCharges,
} from './b2bPlans';

// Sets the B2B packages from the packages Excel, so no plan, price or feature
// is written in the code. Admin can upload a new copy (B2B > Premium Plans >
// Import from Excel), and prisma/b2b_packages.xlsx is applied by itself when
// the server starts, whenever that file has changed.
//
// The tables are found by their headings, not by cell addresses, so rows and
// columns can move:
//   Package | Duration | Free Bonus Days | Listing Price | Platform Fee
//     Any package; one named Top1, Top2… is a Top position.
//   Feature | <a package's name> | <another's> …
//     "Included", "—", or a number (a limit).
//   Package | Target Customer | Positioning
// The GST rate is read from the sheet's own wording ("GST calculated at 18%").
// Only those inputs are read. Totals are worked out here, never taken from
// the sheet's calculated columns.

type Cell = string | number | null | undefined;
type Sheet = { name: string; rows: Cell[][] };

export class PackagesFileError extends Error {}

// ---------------------------------------------------------------------------
// Reading the file. An .xlsx is a zip of XML: only the parts holding the cell
// values are unpacked, and none larger than this.
// ---------------------------------------------------------------------------

const MAX_XML_BYTES = 20 * 1024 * 1024;
const WANTED = /^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/;

const decodeXml = (text: string) =>
  text.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (_all, entity: string) => {
    if (entity === 'amp') return '&';
    if (entity === 'lt') return '<';
    if (entity === 'gt') return '>';
    if (entity === 'quot') return '"';
    if (entity === 'apos') return "'";
    const code = entity[1] === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
    return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });

const attr = (attrs: string, name: string) => new RegExp(`(?:^|\\s)${name}=["']([^"']*)["']`).exec(attrs)?.[1] ?? null;
const textsIn = (xml: string) => [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1])).join('');

const columnIndex = (letters: string) => [...letters].reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0) - 1;

export const readWorkbook = (data: Uint8Array): Sheet[] => {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(data, { filter: (file) => WANTED.test(file.name) && file.originalSize <= MAX_XML_BYTES });
  } catch {
    throw new PackagesFileError('This file could not be read. Please upload an Excel (.xlsx) file.');
  }
  const workbook = files['xl/workbook.xml'];
  const rels = files['xl/_rels/workbook.xml.rels'];
  if (!workbook || !rels) throw new PackagesFileError('This is not an Excel (.xlsx) file.');

  const shared = files['xl/sharedStrings.xml']
    ? [...strFromU8(files['xl/sharedStrings.xml']).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)]
        .map((m) => textsIn((m[1] || '').replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')))
    : [];

  const targets = new Map<string, string>();
  for (const m of strFromU8(rels).matchAll(/<Relationship\b([^>]*)>/g)) {
    const id = attr(m[1], 'Id');
    const target = attr(m[1], 'Target');
    if (id && target) targets.set(id, target.replace(/^\/?(xl\/)?/, 'xl/'));
  }

  const sheets: Sheet[] = [];
  for (const m of strFromU8(workbook).matchAll(/<sheet\b([^>]*)>/g)) {
    const xml = files[targets.get(attr(m[1], 'r:id') || '') || ''];
    if (!xml) continue;
    const rows: Cell[][] = [];
    for (const c of strFromU8(xml).matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /^([A-Z]+)(\d+)$/.exec(attr(c[1], 'r') || '');
      if (!ref || !c[2]) continue;
      const type = attr(c[1], 't');
      const raw = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(c[2])?.[1];
      let value: Cell = null;
      if (type === 's') value = shared[Number(raw)] ?? null;
      else if (type === 'inlineStr') value = textsIn(c[2]);
      else if (type === 'str') value = raw === undefined ? null : decodeXml(raw);
      else if (type !== 'b' && type !== 'e' && raw !== undefined && raw !== '') {
        const n = Number(raw);
        value = Number.isFinite(n) ? n : null;
      }
      (rows[Number(ref[2]) - 1] ||= [])[columnIndex(ref[1])] = value;
    }
    sheets.push({ name: decodeXml(attr(m[1], 'name') || ''), rows });
  }
  return sheets;
};

// ---------------------------------------------------------------------------
// Understanding the sheets
// ---------------------------------------------------------------------------

export type ParsedPlan = {
  name: string;
  durationDays: number;
  bonusDays: number;
  price: number;
  platformFee: number;
  description: string | null;
  targetCustomer: string | null;
  features: B2BPlanFeatures;
};
export type ParsedTop = { rank: number; name: string; durationDays: number; bonusDays: number; price: number; platformFee: number };
export type ParsedPackages = {
  gstPercent: number;
  plans: ParsedPlan[];
  top: ParsedTop[];
  features: { key: string; label: string; doesSomething: boolean }[];
  warnings: string[];
  errors: string[];
};

const text = (value: Cell) => (value === null || value === undefined ? '' : String(value).trim());
const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const amount = (value: Cell): number | null => {
  const n = typeof value === 'number' ? value : Number(text(value).replace(/[₹,\s]/g, ''));
  return text(value) !== '' && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};

// 30, "9 months", "6months", "yearly", "2 years". A month is 30 days, as the
// sheet's own 90 and 180 day packages are.
const days = (value: Cell): number | null => {
  if (typeof value === 'number') return value > 0 ? Math.round(value) : null;
  const t = text(value).toLowerCase();
  if (/year|annual/.test(t)) return Math.round(Number(/\d+/.exec(t)?.[0] || 1) * 365);
  const m = /(\d+(?:\.\d+)?)\s*([a-z])?/.exec(t);
  if (!m) return null;
  const n = Number(m[1]);
  if (m[2] === 'm') return n === 12 ? 365 : Math.round(n * 30);
  if (m[2] === 'w') return Math.round(n * 7);
  return n > 0 ? Math.round(n) : null;
};

const featureValue = (value: Cell) => {
  if (typeof value === 'number') return { enabled: value > 0, limit: value > 0 ? Math.floor(value) : null };
  const t = text(value);
  if (/^(|—|–|-|no|n|x|✗|✘|not included|none|n\/a)$/i.test(t)) return { enabled: false, limit: null };
  const n = /\d+/.exec(t)?.[0];
  return { enabled: true, limit: n ? Number(n) : null };
};

const col = (row: Cell[], heading: RegExp) => {
  for (let i = 0; i < row.length; i++) if (heading.test(text(row[i]))) return i;
  return -1;
};

export const parsePackages = (sheets: Sheet[]): ParsedPackages => {
  const warnings: string[] = [];
  const errors: string[] = [];
  const plans: ParsedPlan[] = [];
  const top: ParsedTop[] = [];
  const gstRates = new Set<number>();
  const fractional: string[] = [];
  const gstColumn: { name: string; shown: number; taxable: number }[] = [];

  // The price tables, and the GST rate from whatever wording states it.
  for (const sheet of sheets) {
    for (let r = 0; r < sheet.rows.length; r++) {
      const row = sheet.rows[r];
      if (!row) continue;
      for (const cell of row) {
        const m = /gst[^0-9%]{0,30}(\d+(?:\.\d+)?)\s*%|(\d+(?:\.\d+)?)\s*%\s*gst/i.exec(text(cell));
        if (m) gstRates.add(Number(m[1] || m[2]));
      }

      const packageCol = col(row, /^package$/i);
      const priceCol = col(row, /listing price/i);
      const feeCol = col(row, /platform fee/i);
      const durationCol = col(row, /^duration/i);
      if (packageCol < 0 || priceCol < 0 || feeCol < 0 || durationCol < 0) continue;
      const bonusCol = col(row, /bonus/i);
      const gstCol = col(row, /gst/i);

      for (r += 1; r < sheet.rows.length; r++) {
        const line = sheet.rows[r];
        const name = text(line?.[packageCol]);
        if (!name) break;
        const duration = days(line[durationCol]);
        const price = amount(line[priceCol]);
        const platformFee = amount(line[feeCol]) ?? 0;
        const bonusDays = bonusCol >= 0 ? Math.max(0, Math.round(amount(line[bonusCol]) ?? 0)) : 0;
        const position = /^top\s*(\d+)$/i.exec(name);
        const label = position ? `${name} (${duration ?? '?'} days)` : name;
        if (duration === null || price === null || price < 1) {
          errors.push(`${label}: the ${duration === null ? 'duration' : 'listing price'} could not be read.`);
          continue;
        }
        if (Math.abs(price - Math.round(price)) > 0.001) fractional.push(`${label}: ${money(price)}`);
        if (gstCol >= 0 && typeof line[gstCol] === 'number') gstColumn.push({ name: label, shown: line[gstCol] as number, taxable: price + platformFee });
        if (position) top.push({ rank: Number(position[1]), name: `Top${Number(position[1])}`, durationDays: duration, bonusDays, price, platformFee });
        else plans.push({ name, durationDays: duration, bonusDays, price, platformFee, description: null, targetCustomer: null, features: {} });
      }
    }
  }

  const planNamed = (name: string) => plans.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());

  // The benefits, then what each plan is for.
  const features: ParsedPackages['features'] = [];
  for (const sheet of sheets) {
    for (let r = 0; r < sheet.rows.length; r++) {
      const row = sheet.rows[r];
      if (!row) continue;

      const featureCol = col(row, /^features?$/i);
      const planCols = row.map((cell, i) => ({ plan: planNamed(text(cell)), i })).filter((c) => c.plan);
      if (featureCol >= 0 && planCols.length > 0) {
        for (r += 1; r < sheet.rows.length; r++) {
          const line = sheet.rows[r];
          const label = text(line?.[featureCol]);
          if (!label) break;
          const key = featureKeyFor(label);
          if (features.some((f) => f.key === key)) {
            warnings.push(`"${label}" means the same as another feature in the sheet, so the later one was used.`);
          } else {
            features.push({ key, label, doesSomething: isKnownFeature(key) });
          }
          for (const { plan, i } of planCols) plan!.features[key] = featureValue(line[i]);
        }
        continue;
      }

      const packageCol = col(row, /^package$/i);
      const targetCol = col(row, /target/i);
      const positioningCol = col(row, /positioning|description/i);
      if (packageCol >= 0 && (targetCol >= 0 || positioningCol >= 0)) {
        for (r += 1; r < sheet.rows.length; r++) {
          const line = sheet.rows[r];
          const plan = planNamed(text(line?.[packageCol]));
          if (!text(line?.[packageCol])) break;
          if (!plan) continue;
          if (targetCol >= 0) plan.targetCustomer = text(line[targetCol]).slice(0, 200) || null;
          if (positioningCol >= 0) plan.description = text(line[positioningCol]).slice(0, 500) || null;
        }
      }
    }
  }

  if (plans.length === 0) errors.push('No packages were found. The sheet needs a table headed Package, Duration, Listing Price and Platform Fee.');
  if (features.length === 0) errors.push('No features were found. The sheet needs a table headed Feature with a column for each package.');
  if (gstRates.size === 0) errors.push('The GST rate was not found. Say it in the sheet, for example "GST calculated at 18%".');
  if (gstRates.size > 1) errors.push(`The sheet mentions different GST rates: ${[...gstRates].join('%, ')}%.`);
  const gstPercent = [...gstRates][0] ?? 0;

  const seenTop = new Set<string>();
  for (const t of top) {
    const key = `${t.rank}:${t.durationDays}`;
    if (seenTop.has(key)) errors.push(`${t.name} for ${t.durationDays} days is in the sheet twice.`);
    seenTop.add(key);
  }
  const seenPlan = new Set<string>();
  for (const p of plans) {
    if (seenPlan.has(p.name.toLowerCase())) errors.push(`The package ${p.name} is in the sheet twice.`);
    seenPlan.add(p.name.toLowerCase());
  }

  for (const f of features) {
    if (!f.doesSomething) warnings.push(`"${f.label}" will be shown on the packages, but the app does nothing for it.`);
  }
  if (fractional.length > 0) {
    warnings.push(`${fractional.length} price${fractional.length === 1 ? ' is' : 's are'} not in whole rupees, for example ${fractional[0]}.`);
  }
  // A total the sheet shows that is neither 18% of the amount nor the amount
  // with it. The amount charged is always worked out from the rate.
  const wrongGst = gstColumn.filter((g) => {
    const tax = (g.taxable * gstPercent) / 100;
    return Math.abs(g.shown - tax) > 1 && Math.abs(g.shown - (g.taxable + tax)) > 1;
  });
  if (wrongGst.length > 0) {
    const g = wrongGst[0];
    warnings.push(`The sheet's GST column looks wrong for ${wrongGst.length} package${wrongGst.length === 1 ? '' : 's'}: ${g.name} shows ${money(g.shown)}, but ${money(g.taxable)} + ${gstPercent}% GST is ${money(Math.round(g.taxable * (100 + gstPercent)) / 100)}. The app charges the correct amount.`);
  }

  return { gstPercent, plans, top, features, warnings, errors };
};

// ---------------------------------------------------------------------------
// Applying them
// ---------------------------------------------------------------------------

const lower = (s: string) => s.trim().toLowerCase();
// Only used for a plan new to the database; admin can change any of them.
const PLAN_COLORS = ['#0EA5E9', '#64748B', '#D97706', '#7C3AED', '#16A34A', '#DB2777'];

// What applying would do, shown to admin first.
export const previewPackages = async (parsed: ParsedPackages) => {
  const [existing, existingFeatures] = await Promise.all([
    prisma.b2BPlan.findMany({ where: { isFree: false, archivedAt: null } }),
    prisma.b2BFeature.findMany({ select: { key: true, label: true } }),
  ]);
  const total = (p: { price: number; platformFee: number }) => planCharges({ ...p, gstPercent: parsed.gstPercent });
  return {
    gstPercent: parsed.gstPercent,
    plans: parsed.plans.map((p) => {
      const was = existing.find((e) => e.kind === 'plan' && lower(e.name) === lower(p.name));
      return {
        name: p.name,
        durationDays: p.durationDays,
        bonusDays: p.bonusDays,
        price: p.price,
        platformFee: p.platformFee,
        total: total(p).total,
        targetCustomer: p.targetCustomer,
        change: was ? 'update' : 'new',
      };
    }),
    topPackages: { count: parsed.top.length, positions: new Set(parsed.top.map((t) => t.rank)).size, durations: [...new Set(parsed.top.map((t) => t.durationDays))].sort((a, b) => a - b) },
    features: parsed.features,
    removed: existing
      .filter((e) => (e.kind === 'plan'
        ? !parsed.plans.some((p) => lower(p.name) === lower(e.name))
        : !parsed.top.some((t) => t.rank === e.rank && t.durationDays === e.durationDays)))
      .map((e) => e.name),
    // Applying takes these off every plan, so what they do stops for
    // businesses already paying for them.
    removedFeatures: existingFeatures.filter((f) => !parsed.features.some((p) => p.key === f.key)).map((f) => f.label),
    warnings: parsed.warnings,
    errors: parsed.errors,
  };
};

export const applyPackages = async (parsed: ParsedPackages) => {
  await noPackagePlan();
  const summary = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('b2b-packages-import'))`;

    await tx.b2BFeature.deleteMany({ where: { key: { notIn: parsed.features.map((f) => f.key) } } });
    for (const [index, feature] of parsed.features.entries()) {
      const data = { label: feature.label, limitLabel: limitLabelFor(feature.key), limitHint: limitHintFor(feature.key), sortOrder: index };
      await tx.b2BFeature.upsert({ where: { key: feature.key }, update: data, create: { key: feature.key, ...data } });
    }

    const existing = await tx.b2BPlan.findMany({ where: { isFree: false } });
    const kept = new Set<string>();
    const shared = { gstPercent: parsed.gstPercent, active: true, archivedAt: null };

    for (const [index, plan] of parsed.plans.entries()) {
      const was = existing.find((e) => e.kind === 'plan' && lower(e.name) === lower(plan.name));
      const data = {
        ...shared,
        kind: 'plan',
        name: plan.name,
        description: plan.description,
        targetCustomer: plan.targetCustomer,
        price: plan.price,
        platformFee: plan.platformFee,
        durationDays: plan.durationDays,
        bonusDays: plan.bonusDays,
        sortOrder: index + 1,
        features: parseFeatures(plan.features),
      };
      const row = was
        ? await tx.b2BPlan.update({ where: { id: was.id }, data })
        : await tx.b2BPlan.create({ data: { ...data, color: PLAN_COLORS[index % PLAN_COLORS.length] } });
      kept.add(row.id);
    }

    for (const position of parsed.top) {
      const was = existing.find((e) => e.kind === 'top' && e.rank === position.rank && e.durationDays === position.durationDays);
      const data = {
        ...shared,
        kind: 'top',
        rank: position.rank,
        name: position.name,
        price: position.price,
        platformFee: position.platformFee,
        durationDays: position.durationDays,
        bonusDays: position.bonusDays,
        sortOrder: 1000 + position.rank,
      };
      const row = was
        ? await tx.b2BPlan.update({ where: { id: was.id }, data })
        : await tx.b2BPlan.create({ data: { ...data, color: '#B45309' } });
      kept.add(row.id);
    }

    // Anything the sheet no longer has: deleted, or hidden when someone has
    // had it, so their subscription and payment keep their package.
    let removed = 0;
    for (const row of existing) {
      if (kept.has(row.id) || row.archivedAt) continue;
      removed += 1;
      if (await tx.b2BSubscription.count({ where: { planId: row.id } })) {
        await tx.b2BPlan.update({ where: { id: row.id }, data: { archivedAt: new Date(), active: false } });
      } else {
        await tx.b2BPlan.delete({ where: { id: row.id } });
      }
    }

    // What it was called before packages came from the sheet.
    await tx.b2BPlan.updateMany({ where: { isFree: true, name: 'Free' }, data: { name: 'No package' } });

    return { plans: parsed.plans.length, topPackages: parsed.top.length, features: parsed.features.length, removed };
  }, { timeout: 60_000, maxWait: 15_000 });
  forgetEntitlements();
  return summary;
};

// ---------------------------------------------------------------------------
// By itself at start-up
// ---------------------------------------------------------------------------

const PACKAGES_FILE = path.join(__dirname, '..', '..', 'prisma', 'b2b_packages.xlsx');
const APPLIED_FILE_KEY = 'B2B_PACKAGES_FILE_HASH';

// Applied once per version of the file. A copy admin uploaded afterwards is
// not overwritten at every restart: only a changed file in the code does that.
export const autoSetPackagesFromFile = async () => {
  try {
    if (!fs.existsSync(PACKAGES_FILE)) return;
    const data = fs.readFileSync(PACKAGES_FILE);
    const hash = crypto.createHash('sha256').update(data).digest('hex');
    const applied = await prisma.setting.findUnique({ where: { key: APPLIED_FILE_KEY } });
    if (applied?.value === hash) return;

    const parsed = parsePackages(readWorkbook(data));
    if (parsed.errors.length > 0) {
      console.warn(`[B2B packages] ${path.basename(PACKAGES_FILE)} was not applied: ${parsed.errors.join(' ')}`);
      return;
    }
    const summary = await applyPackages(parsed);
    await prisma.setting.upsert({
      where: { key: APPLIED_FILE_KEY },
      update: { value: hash },
      create: { key: APPLIED_FILE_KEY, value: hash, description: 'Which version of the B2B packages Excel has been applied.' },
    });
    console.log(`[B2B packages] Set from ${path.basename(PACKAGES_FILE)}: ${summary.plans} plans, ${summary.topPackages} Top packages, ${summary.features} features.`);
    for (const warning of parsed.warnings) console.warn(`[B2B packages] ${warning}`);
  } catch (error: any) {
    console.warn('[B2B packages] Could not apply the packages file:', error?.message || error);
  }
};
