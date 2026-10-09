// The seven categories the app ships dedicated tiles/flows for. Anything else
// admin creates in the catalog is a "custom" category: it has no bespoke
// flow, so it is listed generically and its services open the shared detail
// page (which also lists their sub-services).
export const BUILT_IN_CATEGORY_IDS = [
  'house-workers',
  'skilled-professionals',
  'daily-workers',
  'apartment-community',
  'rentals',
  'delivery-logistics',
  'b2b',
];

// The b2b-textiles / b2b-toys / … rows are B2B's own product groups (managed
// on admin's N2U page), not app categories.
export const isCustomCategory = (categoryId: string | undefined | null): boolean =>
  !!categoryId &&
  !BUILT_IN_CATEGORY_IDS.includes(categoryId) &&
  !categoryId.toLowerCase().startsWith('b2b-');
