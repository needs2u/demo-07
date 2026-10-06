import AsyncStorage from '@react-native-async-storage/async-storage';
import type { B2BBusiness } from './b2bApi';

// "Recent Businesses" on My B2B: the profiles this device opened last, kept
// on the device (it is a convenience list, not account data).

const KEY = 'b2b_recent_businesses';
const LIMIT = 20;

export type RecentBusiness = Pick<B2BBusiness, 'id' | 'name' | 'location' | 'category' | 'rating' | 'reviews' | 'isVerified' | 'isSponsored' | 'images'> &
  Partial<Pick<B2BBusiness, 'logo' | 'coverImage' | 'subCategory' | 'mainCategory' | 'tags'>>;

export const loadRecentBusinesses = async (): Promise<RecentBusiness[]> => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const rows = raw ? JSON.parse(raw) : [];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
};

export const rememberBusiness = async (business: B2BBusiness) => {
  try {
    const entry: RecentBusiness = {
      id: business.id,
      name: business.name,
      location: business.location,
      category: business.category,
      subCategory: business.subCategory,
      mainCategory: business.mainCategory,
      rating: business.rating,
      reviews: business.reviews,
      isVerified: business.isVerified,
      isSponsored: business.isSponsored,
      // Just the picture the card shows; a listing can carry many photos.
      images: business.images?.slice(0, 1) || [],
      logo: business.logo,
      coverImage: business.coverImage,
      tags: business.tags,
    };
    const rows = await loadRecentBusinesses();
    const next = [entry, ...rows.filter((row) => row.id !== business.id)].slice(0, LIMIT);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Not being able to remember a visit is never worth interrupting it.
  }
};
