import { DeviceEventEmitter } from 'react-native';
import apiClient from '../../../api/client';

// What an owner pays to list a rental (backend lib/rentalCosts.ts). Admin sets
// every price, so nothing here names one, and the server works out what is due:
// amounts shown come from it, and what the app sends is never trusted.

// Admin names the property types, so "Apartments", "villa" and "PG / Hostel" all
// have to be recognised. (Same rule as the backend's rentalTypeOf.)
export const rentalTypeOf = (type) => {
  const text = String(type || '').toLowerCase().replace(/[^a-z]/g, '');
  if (text.startsWith('pg') || text.startsWith('hostel') || text.startsWith('coliving')) return 'PG/Hostel';
  if (text.startsWith('apartment') || text === 'flat') return 'Apartment';
  if (text.startsWith('villa')) return 'Villa';
  if (text.startsWith('house')) return 'House';
  if (text.startsWith('commercial')) return 'Commercial Space';
  if (text.startsWith('warehouse')) return 'Warehouse';
  if (text.startsWith('cowork')) return 'Coworking';
  return null;
};

// The sizes a home of this type comes in.
export const homeSizeOptions = (type) => {
  const rentalType = rentalTypeOf(type);
  if (rentalType === 'House') return ['1RK', '1', '2', '3', '4', '5+'];
  if (rentalType === 'Villa') return ['2', '3', '4', '5+'];
  return ['1', '2', '3', '4', '5+'];
};

export const bhkText = (property) => (property?.homeSize === '1RK' ? '1 RK' : `${property?.bedrooms ?? '-'} BHK`);

export const inr = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const dateText = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export const lengthText = (days) => {
  if (days % 365 === 0) return `${days / 365} year${days === 365 ? '' : 's'}`;
  if (days % 30 === 0) return `${days / 30} month${days === 30 ? '' : 's'}`;
  return `${days} days`;
};

// "Up to 10 rooms, 30 beds" / "Up to 25 flats"
export const planLimitText = (plan) => {
  if (!plan.paidInApp) return plan.maxFlats ? `Up to ${plan.maxFlats} flats` : 'Any number of flats';
  const parts = [plan.maxRooms ? `${plan.maxRooms} rooms` : null, plan.maxBeds ? `${plan.maxBeds} beds` : null].filter(Boolean);
  return parts.length > 0 ? `Up to ${parts.join(', ')}` : 'Any number of rooms and beds';
};

// The listing is on a plan, and that plan has ended.
export const planEnded = (property) => {
  if (!property?.rentalSubscriptionId) return false;
  const sub = property.subscription;
  return !sub || !!sub.cancelledAt || new Date(sub.endsAt) <= new Date();
};

export const occupancyTotals = (occupancy) => ({
  rooms: (occupancy || []).reduce((n, r) => n + (r.rooms || 0), 0),
  beds: (occupancy || []).reduce((n, r) => n + (r.rooms || 0) * (r.sharing || 0), 0),
  vacantBeds: (occupancy || []).reduce((n, r) => n + (r.vacantBeds || 0), 0),
});

export const rentalCostsApi = {
  all: () => apiClient.get('/rental-costs').then((res) => res.data),
  quote: (body) => apiClient.post('/rental-costs/quote', body).then((res) => res.data),
  mine: () => apiClient.get('/rental-costs/mine').then((res) => res.data),
  due: (propertyId, planId) => apiClient.get(`/rental-costs/due/${propertyId}`, { params: planId ? { planId } : undefined }).then((res) => res.data),
  confirm: (body) => apiClient.post('/rental-costs/confirm', body).then((res) => res.data),
  requestPlan: (body) => apiClient.post('/rental-costs/requests', body).then((res) => res.data),
  saveVacancy: (propertyId, occupancy) => apiClient.put(`/rental-costs/vacancy/${propertyId}`, { occupancy }).then((res) => res.data),
};

// Pays for a listing through the checkout screen. Resolves once the owner is
// back: { paid: true }, or { paid: false, message? } if it did not go through.
export const payForListing = (navigation, { propertyId, planId, amount }) => new Promise((resolve) => {
  const ref = `rental_${Date.now()}`;
  const cleanup = () => {
    successSub.remove();
    failSub.remove();
    cancelSub.remove();
  };
  const successSub = DeviceEventEmitter.addListener(`PAYMENT_SUCCESS_${ref}`, async (proof) => {
    cleanup();
    try {
      await rentalCostsApi.confirm({ propertyId, planId, orderId: proof.orderId, paymentId: proof.paymentId, signature: proof.signature });
      resolve({ paid: true });
    } catch (error) {
      resolve({
        paid: false,
        message: error?.response?.data?.message || 'We could not confirm your payment just now. Pull down to refresh in a minute; if it still shows unpaid, contact support with your payment details.',
      });
    }
  });
  const failSub = DeviceEventEmitter.addListener(`PAYMENT_FAILED_${ref}`, () => { cleanup(); resolve({ paid: false }); });
  const cancelSub = DeviceEventEmitter.addListener(`PAYMENT_CANCELLED_${ref}`, () => { cleanup(); resolve({ paid: false }); });
  navigation.navigate('PaymentCheckout', {
    amount: Math.round(Number(amount) * 100),
    bookingId: ref,
    rentalPropertyId: propertyId,
    rentalPlanId: planId || undefined,
  });
});
