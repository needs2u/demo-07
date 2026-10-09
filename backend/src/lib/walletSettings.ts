import prisma from '../prismaClient';

// Wallet settings admin controls (Settings > Wallet). They live in the
// key/value Setting table, so adding them needed no new table:
//   PARTNER_MIN_WALLET_BALANCE  the amount a partner must keep in the wallet
//   WALLET_OFFERS               JSON list of discounts for paying by wallet
export const PARTNER_MIN_WALLET_BALANCE_KEY = 'PARTNER_MIN_WALLET_BALANCE';
export const WALLET_OFFERS_KEY = 'WALLET_OFFERS';

export type WalletOfferScope = 'all' | 'category' | 'service';

export interface WalletOffer {
  id: string;
  // What the offer covers: every booking, one category, or one service.
  scope: WalletOfferScope;
  targetId?: string | null;
  targetName?: string | null;
  type: 'percent' | 'flat';
  value: number;
  // Percent offers only: the most the discount can come to. 0 = no cap.
  maxDiscount?: number;
  // The bill must be at least this much for the offer to apply. 0 = any bill.
  minOrder?: number;
  active: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const positive = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// Whatever is stored is read defensively: the settings endpoint accepts any
// text, so a bad row must never turn into a 100%+ or negative discount.
export const parseWalletOffers = (raw: string | null | undefined): WalletOffer[] => {
  if (!raw) return [];
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const offers: WalletOffer[] = [];
  for (const row of list as any[]) {
    if (!row || typeof row !== 'object') continue;
    const scope: WalletOfferScope = row.scope === 'category' || row.scope === 'service' ? row.scope : 'all';
    const type = row.type === 'flat' ? 'flat' : 'percent';
    const value = type === 'percent' ? Math.min(100, positive(row.value)) : positive(row.value);
    if (value <= 0) continue;
    if (scope !== 'all' && !row.targetId) continue;
    offers.push({
      id: String(row.id || `${scope}-${row.targetId || 'all'}-${offers.length}`),
      scope,
      targetId: scope === 'all' ? null : String(row.targetId),
      targetName: row.targetName ? String(row.targetName) : null,
      type,
      value,
      maxDiscount: positive(row.maxDiscount),
      minOrder: positive(row.minOrder),
      active: row.active !== false,
    });
  }
  return offers;
};

// What one offer takes off a bill of `amount` (never more than the bill).
export const walletDiscountFor = (offer: WalletOffer | null | undefined, amount: number): number => {
  const bill = positive(amount);
  if (!offer || !offer.active || bill <= 0) return 0;
  if (offer.minOrder && bill < offer.minOrder) return 0;
  let discount = offer.type === 'percent' ? (bill * offer.value) / 100 : offer.value;
  if (offer.type === 'percent' && offer.maxDiscount) discount = Math.min(discount, offer.maxDiscount);
  return round2(Math.min(discount, bill));
};

const SCOPE_ORDER: WalletOfferScope[] = ['service', 'category', 'all'];

// The offer for a booking. The most specific one wins: an offer set on the
// service itself, else one on its category, else the one for all bookings.
// Two offers at the same level: the one that saves the customer more.
export const pickWalletOffer = (
  offers: WalletOffer[],
  target: { categoryId?: string | null; subcategoryId?: string | null },
  amount: number,
): WalletOffer | null => {
  for (const scope of SCOPE_ORDER) {
    const matching = offers.filter((offer) => {
      if (!offer.active || offer.scope !== scope) return false;
      if (scope === 'service') return !!target.subcategoryId && offer.targetId === target.subcategoryId;
      if (scope === 'category') return !!target.categoryId && offer.targetId === target.categoryId;
      return true;
    });
    if (matching.length === 0) continue;
    return matching.reduce((best, offer) => (walletDiscountFor(offer, amount) > walletDiscountFor(best, amount) ? offer : best));
  }
  return null;
};

export const loadWalletOffers = async (): Promise<WalletOffer[]> => {
  const setting = await prisma.setting.findUnique({ where: { key: WALLET_OFFERS_KEY } });
  return parseWalletOffers(setting?.value);
};

// The most a wallet payment may take off a bill of `amount` (the amount
// payable before the wallet discount) for this service.
export const allowedWalletDiscount = async (
  target: { categoryId?: string | null; subcategoryId?: string | null },
  amount: number,
): Promise<number> => {
  const offers = await loadWalletOffers();
  return walletDiscountFor(pickWalletOffer(offers, target, amount), amount);
};

// 0 when admin has not set one.
export const getPartnerMinWalletBalance = async (): Promise<number> => {
  const setting = await prisma.setting.findUnique({ where: { key: PARTNER_MIN_WALLET_BALANCE_KEY } });
  return round2(positive(setting?.value));
};
