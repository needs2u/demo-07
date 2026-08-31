// Fetches the admin-managed SubService catalog (granular options like "Fan
// Installation" under the "Electrician" subcategory) that previously lived
// as hardcoded SUB_SERVICE_FILTERS/SUB_SERVICE_IMAGES constants in
// ServiceFormScreen.tsx. Loaded once (bulk) and cached in memory — both
// ServiceFormScreen.tsx and HouseWorkerDetailsScreen.tsx read from here
// instead of one screen importing the other's internals.
import { useEffect, useState } from 'react';
import apiClient, { resolveImageUrl } from '../api/client';

export interface SubServiceRow {
  id: string;
  subcategoryId: string;
  name: string;
  imageUrl: string | null;
  sortOrder: number;
}

// Apartment & Community's electrician/plumber/AC/laundry subcategories reuse
// the same underlying trade's sub-service catalog rather than having their
// own — same remap ServiceFormScreen.tsx already applied before this catalog
// existed. Shared here so HouseWorkerDetailsScreen.tsx (which receives
// whatever subcategoryId the customer actually tapped, apt-* included)
// resolves to the same rows instead of finding nothing.
export function getEffectiveSubServiceCategoryId(id: string | undefined): string | undefined {
  if (id === 'apt-electrician') return 'electrician';
  if (id === 'apt-plumbing') return 'plumber';
  if (id === 'apt-ac') return 'ac-cooling';
  if (id === 'apt-laundry') return 'laundry';
  return id;
}

// The seed migration deliberately excludes this pseudo-option from the DB —
// it's a generic help/diagnostic entry point, not a real service, and stays
// client-injected here to preserve the existing "always first" behavior.
export const BOOK_AN_ADVISOR = 'Book an Advisor';

let cache: SubServiceRow[] | null = null;
let inFlight: Promise<SubServiceRow[]> | null = null;

const fetchAll = (): Promise<SubServiceRow[]> => {
  if (cache) return Promise.resolve(cache);
  if (inFlight) return inFlight;

  inFlight = apiClient
    .get('/categories/subcategories/services/all')
    .then((res) => {
      const rows: SubServiceRow[] = (res.data || []).map((s: any) => ({
        id: s.id || s._id,
        subcategoryId: s.subcategoryId,
        name: s.name,
        imageUrl: s.imageUrl || null,
        sortOrder: s.sortOrder ?? 0,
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

export interface SubServiceOptions {
  options: string[];
  imagesByName: Record<string, string | null>;
  loading: boolean;
  // True only when the DB actually has sub-service rows for this
  // subcategory — lets the caller fall back to a generic filter (e.g. the
  // Standard/Express delivery speed picker) for anything not covered by
  // the admin-managed catalog, instead of showing an empty "Book an
  // Advisor"-only grid.
  hasData: boolean;
}

/**
 * Returns the "Book an Advisor" entry plus every admin-managed sub-service
 * option for a given (already category/apartment-remapped) subcategory id,
 * sorted by sortOrder, along with a name -> resolved image lookup.
 */
export function useSubServiceOptions(subcategoryId: string | undefined): SubServiceOptions {
  const [rows, setRows] = useState<SubServiceRow[] | null>(cache);
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    let cancelled = false;
    if (cache) {
      setRows(cache);
      setLoading(false);
      return;
    }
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
  }, []);

  if (!subcategoryId || !rows) {
    return { options: [BOOK_AN_ADVISOR], imagesByName: {}, loading, hasData: false };
  }

  const matched = rows
    .filter((r) => r.subcategoryId === subcategoryId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const imagesByName: Record<string, string | null> = {};
  matched.forEach((r) => {
    imagesByName[r.name] = resolveImageUrl(r.imageUrl);
  });

  return {
    options: [BOOK_AN_ADVISOR, ...matched.map((r) => r.name)],
    imagesByName,
    loading,
    hasData: matched.length > 0,
  };
}
