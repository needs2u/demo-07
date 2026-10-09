import { useEffect } from 'react';
import { useStore } from '../store/useStore';

// Discounts for paying by wallet, set by admin (Settings > Wallet) for all
// bookings, one category or one service. The rules here mirror the server's
// (backend/src/lib/walletSettings.ts), which is what actually decides how
// much is honoured; the app only works out the same number to show it.

export type WalletOfferScope = 'all' | 'category' | 'service';

export interface WalletOffer {
  id: string;
  scope: WalletOfferScope;
  targetId?: string | null;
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

// Reads the WALLET_OFFERS setting. Anything malformed is dropped.
export const parseWalletOffers = (raw: unknown): WalletOffer[] => {
  if (typeof raw !== 'string' || !raw) return [];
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
export const pickWalletOffer = (
  offers: WalletOffer[] | null | undefined,
  target: { categoryId?: string | null; subcategoryId?: string | null },
  amount: number,
): WalletOffer | null => {
  for (const scope of SCOPE_ORDER) {
    const matching = (offers || []).filter((offer) => {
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

const plain = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

// "5% off" / "₹20 off", for the tag next to Wallet in the payment list.
export const walletOfferLabel = (offer: WalletOffer | null | undefined): string => {
  if (!offer) return '';
  return offer.type === 'percent' ? `${plain(offer.value)}% off` : `₹${plain(offer.value)} off`;
};

// The small print under it: the cap and the minimum bill, when there are any.
export const walletOfferTerms = (offer: WalletOffer | null | undefined): string => {
  if (!offer) return '';
  const terms: string[] = [];
  if (offer.type === 'percent' && offer.maxDiscount) terms.push(`up to ₹${plain(offer.maxDiscount)}`);
  if (offer.minOrder) terms.push(`on bills of ₹${plain(offer.minOrder)} or more`);
  return terms.join(', ');
};

// The offers admin has set, refreshed whenever a payment page opens so a
// change in admin shows without restarting the app.
export const useWalletOffers = (): WalletOffer[] => {
  const offers = useStore((state) => state.walletOffers);
  const loadPlatformSettings = useStore((state) => state.loadPlatformSettings);
  useEffect(() => {
    loadPlatformSettings();
  }, [loadPlatformSettings]);
  return offers;
};
