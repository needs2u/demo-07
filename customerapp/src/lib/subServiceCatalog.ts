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
  // the admin-managed catalog, instead of showing an empty grid.
  hasData: boolean;
}

/**
 * Returns every admin-managed sub-service option for a given (already
 * category/apartment-remapped) subcategory id, sorted by sortOrder, along
 * with a name -> resolved image lookup.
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
    return { options: [], imagesByName: {}, loading, hasData: false };
  }

  const matched = rows
    .filter((r) => r.subcategoryId === subcategoryId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const imagesByName: Record<string, string | null> = {};
  matched.forEach((r) => {
    imagesByName[r.name] = resolveImageUrl(r.imageUrl);
  });

  return {
    options: matched.map((r) => r.name),
    imagesByName,
    loading,
    hasData: matched.length > 0,
  };
}
