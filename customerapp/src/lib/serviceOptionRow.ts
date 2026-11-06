// Service Options: the layer under a sub-service, for Skilled Professionals
// (AC & Cooling Services > AC Installation > Split AC).
//
// In the app an option is simply a sub-service row with a longer name. The
// picker cards, cart, bill and booking all look a row up by name, so they
// price an option with no code of their own, and the name they send is the one
// the server checks against. Keep in step with the backend's
// lib/serviceOptions.ts and resolvePickPricing.
export const serviceOptionBookingName = (subServiceName: string, optionName: string): string =>
  `${subServiceName} - ${optionName}`;

// An option's row: what admin set on the option, and the sub-service's value
// wherever it was left blank. An amount and its percent/flat type go together,
// as in resolveEffectivePricing, and so do "needs an advance" and its amount:
// a type or amount the sub-service holds beside a blank means nothing, and
// (older rows have them) must not be picked up here, or the bill disagrees with
// the server's price check.
export function mergeServiceOption<T extends Record<string, any>>(subService: T, option: any): T {
  const pair = (amount: any, type: any, parentAmount: any, parentType: any) =>
    amount == null ? [parentAmount, parentType] : [amount, type ?? (parentAmount == null ? null : parentType)];
  const list = (own: string[] | null | undefined, parent: string[]) => (own && own.length > 0 ? own : parent);
  const [discount, discountType] = pair(option.discount, option.discountType, subService.discount, subService.discountType);
  const [gstRate, gstType] = pair(option.gstRate, option.gstType, subService.gstRate, subService.gstType);
  const [convenienceRate, convenienceType] = pair(option.convenienceRate, option.convenienceType, subService.convenienceRate, subService.convenienceType);
  const [insuranceFee, insuranceType] = pair(option.insuranceFee, option.insuranceType, subService.insuranceFee, subService.insuranceType);
  const [platformFee, platformFeeType] = pair(option.platformFee, option.platformFeeType, subService.platformFee, subService.platformFeeType);
  return {
    ...subService,
    id: option.id || option._id,
    name: serviceOptionBookingName(subService.name, option.name),
    optionName: option.name,
    isServiceOption: true,
    optionNames: [],
    description: option.description || subService.description,
    imageUrl: option.imageUrl || subService.imageUrl,
    estimatedTime: option.estimatedTime || subService.estimatedTime,
    displayRating: option.displayRating ?? subService.displayRating,
    displayReviews: option.displayReviews ?? subService.displayReviews,
    sortOrder: option.sortOrder ?? 0,
    price: option.price ?? subService.price,
    discount,
    discountType,
    strikeoutPrice: option.strikeoutPrice ?? subService.strikeoutPrice,
    gstRate,
    gstType,
    convenienceRate,
    convenienceType,
    insuranceFee,
    insuranceType,
    platformFee,
    platformFeeType,
    visitationFee: option.visitationFee ?? subService.visitationFee,
    chargesType: option.chargesType ?? subService.chargesType,
    advanceRequired: option.advanceRequired ?? subService.advanceRequired,
    advanceAmount: option.advanceRequired == null
      ? subService.advanceAmount
      : (option.advanceAmount ?? (subService.advanceRequired == null ? null : subService.advanceAmount)),
    whatsIncluded: list(option.whatsIncluded, subService.whatsIncluded),
    whatsNotIncluded: list(option.whatsNotIncluded, subService.whatsNotIncluded),
    whyChooseUs: list(option.whyChooseUs, subService.whyChooseUs),
    trustSafety: list(option.trustSafety, subService.trustSafety),
    // Trending and Recommended are set on the sub-service.
    isTrending: false,
    isRecommended: false,
  };
}
