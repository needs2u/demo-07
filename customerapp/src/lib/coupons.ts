// Small coupon helpers shared by the cart and the Book Now screen.

// Whether a coupon should be offered in the "available coupons" list. An
// expired one used to be listed and only refused when tapped.
export const isCouponUsable = (coupon: any): boolean =>
  !!coupon && !!coupon.isActive && (!coupon.expiryDate || new Date(coupon.expiryDate).getTime() > Date.now());

// One id per checkout, sent with every booking that checkout creates. A
// cart with several services becomes several bookings; the server uses this
// to count them as a single use of the coupon.
export const newCheckoutId = (): string => `co-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
