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
