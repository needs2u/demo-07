// Fetches the admin-managed SubService catalog (granular options like "Fan
// Installation" under the "Electrician" subcategory) that previously lived
// as hardcoded SUB_SERVICE_FILTERS/SUB_SERVICE_IMAGES constants in
// ServiceFormScreen.tsx. Loaded once (bulk) and cached in memory — both
// ServiceFormScreen.tsx and HouseWorkerDetailsScreen.tsx read from here
// instead of one screen importing the other's internals.
import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import apiClient, { resolveImageUrl } from '../api/client';
import { mergeServiceOption } from './serviceOptionRow';

export interface SubServiceRow {
  id: string;
  subcategoryId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  // null = inherit the parent Subcategory's estimatedTime.
  estimatedTime: string | null;
  // The rating and review count admin entered for this sub-service's card.
  displayRating: number | null;
  displayReviews: string | null;
  sortOrder: number;
  // Pricing/fee overrides — null/undefined on any of these means "inherit
  // the parent Subcategory's value", same convention the backend schema
  // uses (see resolveEffectivePricing below, which is the single place
  // that convention is actually applied).
  price: number | null;
  discount: number | null;
  discountType: 'percent' | 'flat' | null;
  strikeoutPrice: number | null;
  gstRate: number | null;
  gstType: 'percent' | 'flat' | null;
  convenienceRate: number | null;
  convenienceType: 'percent' | 'flat' | null;
  insuranceFee: number | null;
  insuranceType: 'percent' | 'flat' | null;
  platformFee: number | null;
  platformFeeType: 'percent' | 'flat' | null;
  visitationFee: number | null;
  chargesType: 'Inclusive' | 'Exclusive' | null;
  // Advance payment (see lib/advancePayment.ts). advanceRequired null =
  // do what the parent does; advanceAmount null = the parent's amount.
  advanceRequired: boolean | null;
  advanceAmount: number | null;
  // Detail-page sections. Empty means admin entered nothing for this
  // sub-service, in which case the parent Subcategory's list is shown.
  whatsIncluded: string[];
  whatsNotIncluded: string[];
  whyChooseUs: string[];
  trustSafety: string[];
  isTrending: boolean;
  isRecommended: boolean;
  // Service Options (lib/serviceOptionRow.ts). Each one is a row of its own,
  // in the same lists. On a sub-service: its options' row names, which the
  // customer chooses from before booking.
  optionNames: string[];
  // On an option's row: that it is one, and its short name for its card.
  isServiceOption: boolean;
  optionName: string | null;
}

// A sub-service's fields are null wherever admin left them blank ("inherit
// the parent"), so this is the one place that inheritance actually gets
// resolved into concrete values a price calculation can use — instead of
// each caller re-implementing "row.field ?? parent.field" and risking one
// of them getting it wrong or forgetting a field.
export function resolveEffectivePricing(subService: SubServiceRow | undefined, parent: any): any {
  if (!subService) return parent;
  // An amount and its percent/flat type inherit together. They used to
  // inherit separately, so a sub-service with a blank rate but its own saved
  // type (admin's form always saved one) took the parent's "10" and read it
  // as ₹10 flat instead of 10% — undercharging, and failing the server's
  // price check when two such items shared a cart. Keep in step with
  // backend/src/routes/bookings.ts.
  const pair = (amount: number | null | undefined, type: string | null | undefined, parentAmount: any, parentType: any) =>
    amount == null ? [parentAmount, parentType] : [amount, type ?? parentType];
  const [discount, discountType] = pair(subService.discount, subService.discountType, parent?.discount, parent?.discountType);
  const [gstRate, gstType] = pair(subService.gstRate, subService.gstType, parent?.gstRate, parent?.gstType);
  const [convenienceRate, convenienceType] = pair(subService.convenienceRate, subService.convenienceType, parent?.convenienceRate, parent?.convenienceType);
  const [insuranceFee, insuranceType] = pair(subService.insuranceFee, subService.insuranceType, parent?.insuranceFee, parent?.insuranceType);
  const [platformFee, platformFeeType] = pair(subService.platformFee, subService.platformFeeType, parent?.platformFee, parent?.platformFeeType);
  return {
    ...parent,
    price: subService.price ?? parent?.price,
    discount,
    discountType,
    strikeoutPrice: subService.strikeoutPrice ?? parent?.strikeoutPrice,
    gstRate,
    gstType,
    convenienceRate,
    convenienceType,
    insuranceFee,
    insuranceType,
    platformFee,
    platformFeeType,
    visitationFee: subService.visitationFee ?? parent?.visitationFee,
    chargesType: subService.chargesType ?? parent?.chargesType,
    // Same rule as the backend: a sub-service that does not say whether it
    // needs an advance does what its parent does, amount included.
    advanceRequired: subService.advanceRequired ?? parent?.advanceRequired,
    advanceAmount: subService.advanceRequired == null ? parent?.advanceAmount : (subService.advanceAmount ?? parent?.advanceAmount),
  };
}

// What one unit actually costs: the configured price less the service's own
// discount. BookingScreen and CartScreen both charge this, and the backend's
// price check expects it.
export function resolveDiscountedUnitPrice(pricing: any, fallbackPrice: number): number {
  const price = pricing?.price || fallbackPrice;
  const discount = pricing?.discount
    ? (pricing.discountType === 'flat' ? pricing.discount : (price * pricing.discount) / 100)
    : 0;
  return Math.max(0, price - discount);
}

// Reward coins may cover at most 10% of what is finally charged — the rule
// the backend enforces. `totalBeforeCoins` is the bill after any coupon.
export function maxRewardCoins(balance: number | null | undefined, baseAmount: number, totalBeforeCoins: number): number {
  return Math.max(0, Math.min(balance || 0, Math.floor(baseAmount * 0.1), Math.floor(totalBeforeCoins / 11)));
}

// Apartment & Community is now a fully normal, admin-managed category with
// real subcategory ids — the apt-electrician/apt-plumbing/apt-ac/apt-laundry
// ids this used to remap were never real DB rows to begin with, and nothing
// in the app produces them anymore (see the SUBCAT_MAPPING removal in
// useStore.ts). Kept as a passthrough rather than removed outright, since
// ServiceFormScreen.tsx and HouseWorkerDetailsScreen.tsx both still call it.
export function getEffectiveSubServiceCategoryId(id: string | undefined): string | undefined {
  return id;
}

let cache: SubServiceRow[] | null = null;
// Whether the most recent fetch failed. An empty list then means "could not
// load", not "this service has no sub-services" — callers must not treat
// the two alike.
let lastLoadFailed = false;
let inFlight: Promise<SubServiceRow[]> | null = null;

// `fresh` asks the server again even when a list is already held. The held
// list stays in place until the new one arrives: screens used to empty it
// first, so a page opened in the meantime had no sub-services to show and
// drew the parent service's picture and price until the download finished.
const fetchAll = (fresh = false): Promise<SubServiceRow[]> => {
  if (cache && !fresh) return Promise.resolve(cache);
  if (inFlight) return inFlight;

  inFlight = apiClient
    .get('/categories/subcategories/services/all')
    .then((res) => {
      // Sub-services and options admin has switched off are never offered.
      const rows: SubServiceRow[] = (res.data || []).filter((s: any) => s.active !== false).flatMap((s: any) => {
        const row: SubServiceRow = {
        id: s.id || s._id,
        subcategoryId: s.subcategoryId,
        name: s.name,
        description: s.description || null,
        imageUrl: s.imageUrl || null,
        estimatedTime: s.estimatedTime || null,
        displayRating: s.displayRating ?? null,
        displayReviews: s.displayReviews ?? null,
        sortOrder: s.sortOrder ?? 0,
        price: s.price ?? null,
        discount: s.discount ?? null,
        discountType: s.discountType ?? null,
        strikeoutPrice: s.strikeoutPrice ?? null,
        gstRate: s.gstRate ?? null,
        gstType: s.gstType ?? null,
        convenienceRate: s.convenienceRate ?? null,
        convenienceType: s.convenienceType ?? null,
        insuranceFee: s.insuranceFee ?? null,
        insuranceType: s.insuranceType ?? null,
        platformFee: s.platformFee ?? null,
        platformFeeType: s.platformFeeType ?? null,
        visitationFee: s.visitationFee ?? null,
        chargesType: s.chargesType ?? null,
        advanceRequired: s.advanceRequired ?? null,
        advanceAmount: s.advanceAmount ?? null,
        whatsIncluded: s.whatsIncluded || [],
        whatsNotIncluded: s.whatsNotIncluded || [],
        whyChooseUs: s.whyChooseUs || [],
        trustSafety: s.trustSafety || [],
        isTrending: !!s.isTrending,
        isRecommended: !!s.isRecommended,
        optionNames: [],
        isServiceOption: false,
        optionName: null,
        };
        const options = (s.serviceOptions || [])
          .filter((option: any) => option.active !== false)
          .map((option: any) => mergeServiceOption(row, option));
        row.optionNames = options.map((option: SubServiceRow) => option.name);
        return [row, ...options];
      });
      cache = rows;
      lastLoadFailed = false;
      return rows;
    })
    .catch((err) => {
      console.warn('Failed to fetch sub-service catalog:', err);
      lastLoadFailed = true;
      // Keep showing what was already loaded.
      return cache || [];
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
};

// The sub-services already loaded, for code that is not a component. Empty
// until the first load finishes; a component that needs it to fill in should
// also call useAllSubServiceRows().
export const getLoadedSubServiceRows = (): SubServiceRow[] => cache || [];

// For callers outside React (the store's trending/recommended loaders).
export const loadSubServiceRows = (): Promise<SubServiceRow[]> => fetchAll();

export interface SubServiceOptions {
  options: string[];
  imagesByName: Record<string, string | null>;
  // Full row (pricing/fee fields included) keyed by name — case/whitespace
  // normalized, since name is the only identifier carried through the
  // booking flow (see subServicePreference on Booking). Used to resolve the
  // actual rate a selected sub-service should charge, via
  // resolveEffectivePricing above.
  rowsByName: Record<string, SubServiceRow>;
  loading: boolean;
  // True only when the DB actually has sub-service rows for this
  // subcategory — lets the caller fall back to a generic filter (e.g. the
  // Standard/Express delivery speed picker) for anything not covered by
  // the admin-managed catalog, instead of showing an empty grid.
  hasData: boolean;
  // The catalog could not be fetched, so `hasData: false` says nothing
  // about whether this service really has sub-services.
  loadFailed: boolean;
}

export const normalizeSubServiceName = (name: string | null | undefined): string =>
  (name || '').trim().toLowerCase();

// rate/amount + type ("percent" of base, or a flat rupee amount) — the one
// shared implementation BookingScreen.tsx, CartScreen.tsx, and the
// backend's independent server-side re-validation all use, so none of them
// can drift out of sync on what a given rate actually means.
export const resolveFeeAmount = (rate: number | null | undefined, type: string | null | undefined, base: number): number => {
  const r = rate || 0;
  return type === 'flat' ? r : base * (r / 100);
};

/**
 * Same underlying cache as useSubServiceOptions, but unfiltered — for
 * screens like CartScreen that need to resolve pricing across items from
 * several different subcategories at once, where calling the per-subcategory
 * hook once per item isn't possible (hook count would vary with cart size).
 */
export function useAllSubServiceRows(): { rows: SubServiceRow[]; loading: boolean } {
  const [rows, setRows] = useState<SubServiceRow[] | null>(cache);
  const [loading, setLoading] = useState(!cache);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      // Only "loading" when there is nothing to show yet.
      setLoading(!cache);
      fetchAll(true).then((all) => {
        if (!cancelled) {
          setRows(all);
          setLoading(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }, [])
  );

  return { rows: rows || [], loading };
}

/**
 * Returns every admin-managed sub-service option for a given (already
 * category/apartment-remapped) subcategory id, sorted by sortOrder, along
 * with a name -> resolved image lookup.
 */
export function useSubServiceOptions(subcategoryId: string | undefined): SubServiceOptions {
  const [rows, setRows] = useState<SubServiceRow[] | null>(cache);
  const [loading, setLoading] = useState(!cache);
  const [loadFailed, setLoadFailed] = useState(false);

  // Refetches every time this screen gains focus rather than once per app
  // session — the module-level cache above previously meant an admin
  // adding/renaming/re-imaging a sub-service never showed up until the app
  // was force-closed, same class of bug already fixed for
  // categories/subcategories elsewhere.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      // Only "loading" when there is nothing to show yet.
      setLoading(!cache);
      fetchAll(true).then((all) => {
        if (!cancelled) {
          setRows(all);
          setLoadFailed(lastLoadFailed);
          setLoading(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }, [])
  );

  if (!subcategoryId || !rows) {
    return { options: [], imagesByName: {}, rowsByName: {}, loading, hasData: false, loadFailed };
  }

  const matched = rows
    .filter((r) => r.subcategoryId === subcategoryId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const imagesByName: Record<string, string | null> = {};
  const rowsByName: Record<string, SubServiceRow> = {};
  matched.forEach((r) => {
    imagesByName[r.name] = resolveImageUrl(r.imageUrl);
    rowsByName[normalizeSubServiceName(r.name)] = r;
  });
  // The list to choose from is the sub-services; a Service Option is chosen on
  // its sub-service's page, but its row is above for its price and picture.
  const subServices = matched.filter((r) => !r.isServiceOption);

  return {
    options: subServices.map((r) => r.name),
    imagesByName,
    rowsByName,
    loading,
    hasData: subServices.length > 0,
    loadFailed,
  };
}
