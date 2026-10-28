// What a partner's app gets for a booking: the customer's name, and their
// phone once the partner has taken the job (to call them), not their whole
// account (password hash, wallet balance, email, push token), and never the
// start code. The customer reads that code out when the partner arrives, to
// show the partner is really there; the partner's own job lists used to
// carry it.
//
// A job still waiting for a partner (or that expired waiting) goes out to
// every nearby partner, so it shows the customer's name but not their phone.
const BEFORE_ACCEPTED = ['Pending', 'Expired'];
export const partnerFacingBooking = <T extends { user?: any; startOtp?: string | null; status?: string | null }>(booking: T) => {
  const { startOtp, user, ...rest } = booking;
  const withContact = !BEFORE_ACCEPTED.includes(String(booking.status));
  return {
    ...rest,
    user: user ? { id: user.id, _id: user.id, name: user.name, ...(withContact && { phone: user.phone }), avatar: user.avatar } : user,
  };
};
