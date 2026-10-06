// Fetches the admin-managed SubService catalog (granular options like "Fan
// Installation" under the "Electrician" subcategory) that previously lived
// as hardcoded SUB_SERVICE_FILTERS/SUB_SERVICE_IMAGES constants in
// ServiceFormScreen.tsx. Loaded once (bulk) and cached in memory — both
// ServiceFormScreen.tsx and HouseWorkerDetailsScreen.tsx read from here
// instead of one screen importing the other's internals.
import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import apiClient, { resolveImageUrl } from '../api/client';

export interface SubServiceRow {
  id: string;
  subcategoryId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  // null = inherit the parent Subcategory's estimatedTime.
  estimatedTime: string | null;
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
  // Detail-page sections. Empty means admin entered nothing for this
  // sub-service, in which case the parent Subcategory's list is shown.
  whatsIncluded: string[];
  whatsNotIncluded: string[];
  whyChooseUs: string[];
  trustSafety: string[];
  isTrending: boolean;
  isRecommended: boolean;
}

// A sub-service's fields are null wherever admin left them blank ("inherit
// the parent"), so this is the one place that inheritance actually gets
// resolved into concrete values a price calculation can use — instead of
// each caller re-implementing "row.field ?? parent.field" and risking one
// of them getting it wrong or forgetting a field.
export function resolveEffectivePricing(subService: SubServiceRow | undefined, parent: any): any {
  if (!subService) return parent;
  return {
    ...parent,
    price: subService.price ?? parent?.price,
    discount: subService.discount ?? parent?.discount,
    discountType: subService.discountType ?? parent?.discountType,
    strikeoutPrice: subService.strikeoutPrice ?? parent?.strikeoutPrice,
    gstRate: subService.gstRate ?? parent?.gstRate,
    gstType: subService.gstType ?? parent?.gstType,
    convenienceRate: subService.convenienceRate ?? parent?.convenienceRate,
    convenienceType: subService.convenienceType ?? parent?.convenienceType,
    insuranceFee: subService.insuranceFee ?? parent?.insuranceFee,
    insuranceType: subService.insuranceType ?? parent?.insuranceType,
    platformFee: subService.platformFee ?? parent?.platformFee,
    platformFeeType: subService.platformFeeType ?? parent?.platformFeeType,
    visitationFee: subService.visitationFee ?? parent?.visitationFee,
    chargesType: subService.chargesType ?? parent?.chargesType,
  };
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
let inFlight: Promise<SubServiceRow[]> | null = null;

const fetchAll = (): Promise<SubServiceRow[]> => {
  if (cache) return Promise.resolve(cache);
  if (inFlight) return inFlight;

  inFlight = apiClient
    .get('/categories/subcategories/services/all')
    .then((res) => {
      // Sub-services admin has switched off are never offered.
      const rows: SubServiceRow[] = (res.data || []).filter((s: any) => s.active !== false).map((s: any) => ({
        id: s.id || s._id,
        subcategoryId: s.subcategoryId,
        name: s.name,
        description: s.description || null,
        imageUrl: s.imageUrl || null,
        estimatedTime: s.estimatedTime || null,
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
        whatsIncluded: s.whatsIncluded || [],
        whatsNotIncluded: s.whatsNotIncluded || [],
        whyChooseUs: s.whyChooseUs || [],
        trustSafety: s.trustSafety || [],
        isTrending: !!s.isTrending,
        isRecommended: !!s.isRecommended,
      }));
      cache = rows;
      return rows;
    })
    .catch((err) => {
      console.warn('Failed to fetch sub-service catalog:', err);
      return [];
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
};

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
      cache = null;
      setLoading(true);
      fetchAll().then((all) => {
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

  // Refetches every time this screen gains focus rather than once per app
  // session — the module-level cache above previously meant an admin
  // adding/renaming/re-imaging a sub-service never showed up until the app
  // was force-closed, same class of bug already fixed for
  // categories/subcategories elsewhere.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      cache = null;
      setLoading(true);
      fetchAll().then((all) => {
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

  if (!subcategoryId || !rows) {
    return { options: [], imagesByName: {}, rowsByName: {}, loading, hasData: false };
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

  return {
    options: matched.map((r) => r.name),
    imagesByName,
    rowsByName,
    loading,
    hasData: matched.length > 0,
  };
}
