import prisma from '../prismaClient';

// Time-based service pricing (admin: Settings > Time-Based Pricing). Admin
// names periods of the day — e.g. "Peak Hours" 10:00–14:00 at +20%,
// "Business Hours" 09:00–18:00 at +10% — and a booking whose start time
// falls inside one is priced with that period's adjustment. A time no
// period covers (or no periods at all) is charged the normal price.
//
// Applied to the service's discounted unit price, before fees, so GST and
// the other fees follow the adjusted price. Delivery vehicles price by
// distance instead and are not affected. Kept in step with the customer
// app's src/lib/timePricing.ts.
export const TIME_PRICING_KEY = 'TIME_BASED_PRICING';

export interface TimePricingRule {
  id: string;
  name: string;
  // 24-hour "HH:MM". end before start means the period runs past midnight.
  start: string;
  end: string;
  adjustType: 'percent' | 'flat';
  // Positive raises the price, negative lowers it (e.g. -10 = 10% off)
  adjustValue: number;
  // Empty = every category
  categoryIds: string[];
  active: boolean;
}

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// Read defensively: the settings endpoint stores any text it is given.
export const parseTimePricingRules = (raw: string | null | undefined): TimePricingRule[] => {
  if (!raw) return [];
  let list: unknown;
  try { list = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(list)) return [];
  const rules: TimePricingRule[] = [];
  for (const row of list as any[]) {
    if (!row || typeof row !== 'object') continue;
    const start = String(row.start || '');
    const end = String(row.end || '');
    const value = Number(row.adjustValue);
    const adjustType = row.adjustType === 'flat' ? 'flat' : 'percent';
    if (!HHMM.test(start) || !HHMM.test(end) || !Number.isFinite(value)) continue;
    // A cut of more than 100% would make the service free or negative.
    if (adjustType === 'percent' && (value < -100 || value > 1000)) continue;
    rules.push({
      id: String(row.id || `${start}-${end}`),
      name: String(row.name || 'Special hours').trim().slice(0, 40),
      start,
      end,
      adjustType,
      adjustValue: value,
      categoryIds: Array.isArray(row.categoryIds) ? row.categoryIds.map(String).filter(Boolean) : [],
      active: row.active !== false,
    });
  }
  return rules;
};

export const loadTimePricingRules = async (): Promise<TimePricingRule[]> => {
  const setting = await prisma.setting.findUnique({ where: { key: TIME_PRICING_KEY } });
  return parseTimePricingRules(setting?.value);
};

// Minutes after midnight of the first time in a booking's time text:
// "10:30 AM", "9:00 AM - 11:00 AM" (its start) or 24-hour "14:30".
export const parseBookingTimeMinutes = (time: string | null | undefined): number | null => {
  if (!time) return null;
  const text = String(time);
  const ampm = text.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (ampm) {
    let h = Number(ampm[1]) % 12;
    if (ampm[3].toUpperCase() === 'PM') h += 12;
    return h * 60 + Number(ampm[2]);
  }
  const h24 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  return h24 ? Number(h24[1]) * 60 + Number(h24[2]) : null;
};

const inWindow = (minutes: number, rule: TimePricingRule) => {
  const s = toMinutes(rule.start);
  const e = toMinutes(rule.end);
  if (s === e) return true; // all day
  return s < e ? minutes >= s && minutes < e : minutes >= s || minutes < e;
};

// The period a booking at `time` falls in, for a service in `categoryId`.
// The first matching period in admin's list wins. null = normal price.
export const findTimePricingRule = (
  rules: TimePricingRule[],
  time: string | null | undefined,
  categoryId: string | null | undefined,
): TimePricingRule | null => {
  const minutes = parseBookingTimeMinutes(time);
  if (minutes == null) return null;
  return rules.find((r) =>
    r.active &&
    (r.categoryIds.length === 0 || (!!categoryId && r.categoryIds.includes(categoryId))) &&
    inWindow(minutes, r),
  ) || null;
};

// A unit price with a period's adjustment applied (never below 0).
export const applyTimePricing = (unitPrice: number, rule: TimePricingRule | null): number => {
  if (!rule) return unitPrice;
  const adjusted = rule.adjustType === 'flat'
    ? unitPrice + rule.adjustValue
    : unitPrice * (1 + rule.adjustValue / 100);
  return Math.max(0, Math.round(adjusted * 100) / 100);
};
