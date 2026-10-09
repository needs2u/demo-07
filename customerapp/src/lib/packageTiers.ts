// Package services are shown cheapest tier first: Standard, Silver, Gold,
// Platinum (Apartments & Community's "Standard Package", "Silver Package"
// ...). Alphabetical order, which every other list uses, put them as Gold,
// Platinum, Silver, Standard.
const TIERS = ['standard', 'silver', 'gold', 'platinum'];

// 0-3 for a tier name, a large number for anything else (so it comes after
// the tiers and keeps the list's usual order).
export const packageTierRank = (name: string | null | undefined): number => {
  const lower = String(name || '').toLowerCase();
  const index = TIERS.findIndex((tier) => new RegExp(`\\b${tier}\\b`).test(lower));
  return index === -1 ? TIERS.length : index;
};

// For Array.sort: by tier first, then by name.
export const compareByPackageTier = (aName: string, bName: string): number =>
  packageTierRank(aName) - packageTierRank(bName) || aName.toLowerCase().localeCompare(bName.toLowerCase());
