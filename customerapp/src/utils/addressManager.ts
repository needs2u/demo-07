import AsyncStorage from '@react-native-async-storage/async-storage';

export interface AddressItem {
  id: string;
  title: string;
  subtitle: string;
  type: 'home' | 'work' | 'friend' | 'other' | 'recent';
  isDefault?: boolean;
  flatNo?: string;
  apartmentName?: string;
  streetName?: string;
  locality?: string;
  landmark?: string;
  cityName?: string;
  stateName?: string;
  pinCode?: string;
  lat?: number;
  lng?: number;
}

const STORAGE_KEY = 'saved_addresses';
const SELECTED_ADDRESS_KEY = 'selected_full_address';

/**
 * Builds a genuinely complete address string from an expo-location
 * reverse-geocode result. Was duplicated (and incomplete — silently
 * dropping streetNumber/region/country) across HomeScreen.tsx,
 * DeliveryFlowScreen.tsx, RentalsPostScreen.jsx, and AddressScreen.tsx,
 * each with its own slightly different, equally-incomplete inline
 * version — B2B's location field reads the same shared store value
 * HomeScreen writes here, so the same gap silently showed up there too.
 * BookingScreen.tsx already had the correct, complete version of this
 * (from an earlier fix) — promoted here as the single shared
 * implementation instead of staying local to that one screen.
 */
export const formatGeocodedAddress = (item: {
  streetNumber?: string | null;
  street?: string | null;
  name?: string | null;
  district?: string | null;
  subregion?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
}): string => {
  const streetLine = [item.streetNumber, item.street].filter(Boolean).join(' ');
  const parts = [
    streetLine,
    item.name,
    item.district,
    item.subregion,
    item.city,
    item.region,
    item.postalCode,
    item.country,
  ].filter((p): p is string => !!p && p.trim().length > 0);

  const seen = new Set<string>();
  const uniqueParts = parts.filter((p) => {
    if (seen.has(p)) return false;
    seen.add(p);
    return true;
  });

  return uniqueParts.join(', ');
};

/**
 * Deduplicates an array of AddressItems by matching normalized subtitle or ID.
 */
export const deduplicateAddresses = (list: AddressItem[]): AddressItem[] => {
  if (!Array.isArray(list)) return [];
  const seenIds = new Set<string>();
  const seenSubtitles = new Set<string>();
  const result: AddressItem[] = [];

  for (const item of list) {
    if (!item || !item.subtitle) continue;
    const normalizedSub = item.subtitle.trim().toLowerCase();
    const id = item.id;

    if (seenIds.has(id) || seenSubtitles.has(normalizedSub)) {
      continue;
    }
    seenIds.add(id);
    seenSubtitles.add(normalizedSub);
    result.push(item);
  }
  return result;
};

/**
 * Loads saved addresses from AsyncStorage, automatically deduplicating them.
 */
export const loadAddressesFromStorage = async (): Promise<AddressItem[]> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: AddressItem[] = JSON.parse(raw);
    const cleaned = deduplicateAddresses(parsed);
    // If deduplicated count differs, update storage
    if (cleaned.length !== parsed.length) {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch (e) {
    console.warn('Failed to load addresses from storage:', e);
    return [];
  }
};

/**
 * Saves (adds or updates) an address in AsyncStorage & returns the updated deduplicated list.
 */
export const saveOrUpdateAddress = async (
  newAddress: AddressItem,
  existingList: AddressItem[]
): Promise<AddressItem[]> => {
  const normalizedNewSub = newAddress.subtitle.trim().toLowerCase();
  
  // Check if updating existing by ID
  const existingIndexById = existingList.findIndex(a => a.id === newAddress.id);
  // Check if an address with identical subtitle exists
  const existingIndexBySub = existingList.findIndex(a => a.subtitle.trim().toLowerCase() === normalizedNewSub);

  let updated: AddressItem[];

  if (existingIndexById !== -1) {
    // Update by ID
    updated = [...existingList];
    updated[existingIndexById] = { ...existingList[existingIndexById], ...newAddress };
  } else if (existingIndexBySub !== -1) {
    // Update existing matching subtitle instead of duplicating!
    updated = [...existingList];
    updated[existingIndexBySub] = {
      ...existingList[existingIndexBySub],
      ...newAddress,
      id: existingList[existingIndexBySub].id // Preserve existing ID
    };
  } else {
    // Prepend new unique address
    updated = [newAddress, ...existingList];
  }

  const cleaned = deduplicateAddresses(updated);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    await AsyncStorage.setItem(SELECTED_ADDRESS_KEY, newAddress.subtitle);
  } catch (e) {
    console.warn('Failed to persist addresses:', e);
  }
  return cleaned;
};

/**
 * Deletes an address by ID from AsyncStorage.
 */
export const deleteAddressFromStorage = async (
  addressId: string,
  existingList: AddressItem[]
): Promise<AddressItem[]> => {
  const filtered = existingList.filter(a => a.id !== addressId);
  const cleaned = deduplicateAddresses(filtered);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
  } catch (e) {
    console.warn('Failed to delete address:', e);
  }
  return cleaned;
};

/**
 * Sets an address as default in AsyncStorage.
 */
export const setDefaultAddressInStorage = async (
  addressId: string,
  existingList: AddressItem[]
): Promise<AddressItem[]> => {
  const updated = existingList.map(a => ({
    ...a,
    isDefault: a.id === addressId
  }));
  const cleaned = deduplicateAddresses(updated);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
  } catch (e) {
    console.warn('Failed to set default address:', e);
  }
  return cleaned;
};

/**
 * Extracts latitude and longitude from a Google Maps URL or raw coordinate string.
 * Supports:
 * - https://www.google.com/maps/@17.4401,78.3489,15z
 * - https://maps.google.com/?q=17.4401,78.3489
 * - https://www.google.com/maps/place/.../@17.4401,78.3489...
 * - Raw "17.4401, 78.3489"
 */
export const parseGoogleMapsCoordinates = (url: string): { lat: number; lng: number } | null => {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();

  // 1. Check for @lat,lng format
  const atMatch = trimmed.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (!isNaN(lat) && !isNaN(lng)) return { lat, lng };
  }

  // 2. Check for query parameters q=lat,lng or ll=lat,lng or daddr=lat,lng
  const qMatch = trimmed.match(/[?&](?:q|ll|daddr|destination)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) {
    const lat = parseFloat(qMatch[1]);
    const lng = parseFloat(qMatch[2]);
    if (!isNaN(lat) && !isNaN(lng)) return { lat, lng };
  }

  // 3. Check for raw "lat, lng" pattern
  const rawMatch = trimmed.match(/^(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)$/);
  if (rawMatch) {
    const lat = parseFloat(rawMatch[1]);
    const lng = parseFloat(rawMatch[2]);
    if (!isNaN(lat) && !isNaN(lng)) return { lat, lng };
  }

  return null;
};

