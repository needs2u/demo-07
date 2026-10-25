import React from 'react';
import { Modal, View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from './LucideIcon';
import { TaxesAndFees, taxAndFeeLines } from './TaxesAndFees';
import { useTranslation } from '../constants/translations';
import { SERVICE_IMAGES } from '../constants/mockData';
import { resolveImageUrl, resolveThumbnailUrl } from '../api/client';
import { getLoadedSubServiceRows, normalizeSubServiceName, useAllSubServiceRows, SubServiceRow } from '../lib/subServiceCatalog';
import { bookingAdvance } from '../lib/advancePayment';
import { paymentChargeLabel } from '../lib/paymentCharges';

// The photo for the service a booking was made for. A booking for a
// sub-service (say "2BHK Cleaning" under "Full House Cleaning") shows that
// sub-service's own photo; it used to show the parent service's. Otherwise
// admin's uploaded image for the service, or the bundled one.
export const getBookingServiceImage = (booking: any, size = 200, subServices: SubServiceRow[] = getLoadedSubServiceRows()) => {
  const subcat = booking?.subcategoryId && typeof booking.subcategoryId === 'object' ? booking.subcategoryId : null;
  const parentId: string = subcat?.id || subcat?._id || (typeof booking?.subcategoryId === 'string' ? booking.subcategoryId : '');
  // The booking keeps the sub-service by name (several, comma-separated,
  // when they were booked together); the first one with a photo is used.
  const picked = String(booking?.subServicePreference || '').split(',').map(normalizeSubServiceName).filter(Boolean);
  for (const name of picked) {
    const row = subServices.find((s) => s.subcategoryId === parentId && normalizeSubServiceName(s.name) === name && !!s.imageUrl);
    const own = row ? resolveImageUrl(row.imageUrl) : null;
    if (own) return { uri: resolveThumbnailUrl(own, size, size) || own };
  }
  const raw: string | undefined = (subcat?.images && subcat.images[0]) || subcat?.imageKey;
  if (raw && raw.startsWith('http')) return { uri: resolveThumbnailUrl(raw, size, size) };
  const id: string = subcat?.id || subcat?._id || (typeof booking?.subcategoryId === 'string' ? booking.subcategoryId : '');
  return (
    SERVICE_IMAGES[raw || ''] ||
    SERVICE_IMAGES[id] ||
    SERVICE_IMAGES[id.replace(/-/g, '_')] ||
    require('../../assets/n2pics/help.png')
  );
};

interface Props {
  booking: any | null;
  onClose: () => void;
  // The same action buttons the booking's card shows (track, invoice, cancel…).
  actions?: React.ReactNode;
}

const money = (value: any) => `₹${Number(value || 0).toFixed(2)}`;

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <View className="mt-5">
    <Text className="text-slate-800 font-extrabold text-[13px] mb-2">{title}</Text>
    <View className="bg-slate-50 rounded-2xl px-4 py-1">{children}</View>
  </View>
);

const Row: React.FC<{ label: string; value?: React.ReactNode; valueClassName?: string; last?: boolean }> = ({ label, value, valueClassName, last }) => (
  <View className={`flex-row justify-between items-start py-2.5 ${last ? '' : 'border-b border-slate-200/60'}`}>
    <Text className="text-slate-500 font-semibold text-[11px] mr-4">{label}</Text>
    <Text className={`flex-1 text-right font-bold text-[11px] ${valueClassName || 'text-slate-800'}`}>{value}</Text>
  </View>
);

// Everything known about one service booking, opened from "View Details" on
// a My Bookings card.
export const BookingDetailsModal: React.FC<Props> = ({ booking, onClose, actions }) => {
  const { t } = useTranslation();
  // Loads the sub-services if they are not loaded yet, and redraws the photo
  // when they arrive.
  const { rows: subServices } = useAllSubServiceRows();
  if (!booking) return null;

  const subcat = booking.subcategoryId && typeof booking.subcategoryId === 'object' ? booking.subcategoryId : null;
  const serviceName = t(subcat?.name || booking.serviceName) || subcat?.name || booking.serviceName || 'Service';
  const status: string = booking.status || 'Pending';
  const statusColor = status === 'Completed' ? 'text-[#2CA01C]'
    : status === 'Cancelled' || status === 'Expired' ? 'text-red-600'
    : 'text-[#083281]';
  const partner = booking.workerId;
  const bookedOn = booking.createdAt ? new Date(booking.createdAt) : null;
  const payment = booking.paymentMethod === 'COD' ? 'Cash on Delivery' : (t(booking.paymentMethod) || booking.paymentMethod);

  // Same lines, labels and order as the price breakdown shown while booking
  // (BookingScreen.tsx). Only charges that were actually applied are listed.
  const charges: [string, string][] = ([
    [t('base_rate') || 'Item Total', booking.baseAmount, ''],
    [t('visitation_charges') || 'Visitation Charges', booking.visitationFee, '+'],
    [t('Priority Fee') || 'Priority Tip', booking.priorityFee, '+'],
    ['Cash on Delivery Fee', booking.codFee, '+'],
    [paymentChargeLabel(booking.paymentMethod), booking.paymentFee, '+'],
  ] as [string, number, string][])
    .filter(([, amount]) => Number(amount) > 0)
    .map(([label, amount, sign]) => [label, `${sign}${money(amount)}`]);
  // The base rate comes first, then taxes and fees, then the other charges.
  const baseShown = Number(booking.baseAmount) > 0 ? 1 : 0;
  const discount = Number(booking.discountAmount) || 0;
  const coins = Number(booking.coinsUsed) || 0;
  const walletOffer = Number(booking.walletDiscount) || 0;
  // Cash on Delivery with an advance paid online while booking.
  const { advance, afterService } = bookingAdvance(booking);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-row items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <Text className="text-slate-800 font-extrabold text-base">Booking Details</Text>
          <TouchableOpacity onPress={onClose} hitSlop={10} className="bg-slate-100 rounded-full p-2 active:scale-95">
            <LucideIcon name="X" size={16} color="#334155" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <Image
            source={getBookingServiceImage(booking, 800, subServices)}
            style={{ width: '100%', aspectRatio: 1.6, borderRadius: 20, backgroundColor: '#F1F5F9' }}
            contentFit="cover"
          />

          <View className="flex-row justify-between items-start mt-4">
            <View className="flex-1 pr-3">
              <Text className="text-slate-800 font-extrabold text-lg">{serviceName}</Text>
              {booking.subServicePreference ? (
                <Text className="text-slate-500 font-semibold text-xs mt-0.5">{booking.subServicePreference}</Text>
              ) : null}
              <Text className="text-slate-400 font-bold text-[10px] mt-1">ID: #{String(booking.id).slice(-6).toUpperCase()}</Text>
            </View>
            <Text className={`${statusColor} font-extrabold text-xs`}>{t(status) || status}</Text>
          </View>

          <Section title="Schedule">
            <Row label="Date" value={booking.date} />
            <Row label="Time" value={booking.time} />
            {subcat?.estimatedTime ? <Row label="Estimated duration" value={subcat.estimatedTime} /> : null}
            {booking.quantity > 1 ? <Row label="Quantity" value={String(booking.quantity)} /> : null}
            <Row
              label="Booked on"
              value={bookedOn ? `${bookedOn.toLocaleDateString()} ${bookedOn.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '—'}
              last
            />
          </Section>

          <Section title="Location">
            <Row label={booking.dropAddress ? 'Pickup address' : 'Service address'} value={booking.address || '—'} last={!booking.dropAddress} />
            {booking.dropAddress ? <Row label="Drop address" value={booking.dropAddress} last /> : null}
          </Section>

          <Section title="Service Partner">
            {partner ? (
              <Row label="Name" value={partner.name || 'Partner'} last />
            ) : (
              <Row label="Partner" value={status === 'Pending' ? 'Searching for partner…' : 'Not assigned'} last />
            )}
          </Section>

          <Section title="Payment">
            {charges.slice(0, baseShown).map(([label, amount]) => (
              <Row key={label} label={label} value={amount} />
            ))}
            <TaxesAndFees
              lines={taxAndFeeLines({ gst: booking.gstAmount, convenience: booking.convenienceFee, platform: booking.platformFee, insurance: booking.insuranceFee })}
              style={{ paddingTop: 10, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(226,232,240,0.6)' }}
              labelStyle={{ fontSize: 11 }}
              valueStyle={{ fontSize: 11, color: '#1e293b' }}
            />
            {charges.slice(baseShown).map(([label, amount]) => (
              <Row key={label} label={label} value={amount} />
            ))}
            {discount > 0 ? (
              <Row label={booking.couponCode ? `Coupon Discount (${booking.couponCode})` : 'Coupon Discount'} value={`-${money(discount)}`} valueClassName="text-[#2CA01C]" />
            ) : null}
            {coins > 0 ? <Row label="Reward Coins Discount" value={`-${money(coins)}`} valueClassName="text-[#d97706]" /> : null}
            {walletOffer > 0 ? <Row label="Wallet Offer" value={`-${money(walletOffer)}`} valueClassName="text-[#2CA01C]" /> : null}
            <Row label={t('total') || 'Total Amount'} value={money(booking.amount)} valueClassName="text-[#083281]" />
            {advance > 0 ? <Row label="Advance paid online" value={money(advance)} valueClassName="text-[#2CA01C]" /> : null}
            {advance > 0 ? (
              <Row label={status === 'Completed' ? 'Paid in cash after the service' : 'Pay in cash after the service'} value={money(afterService)} />
            ) : null}
            <Row label="Payment method" value={payment} last />
          </Section>

          {booking.notes ? (
            <Section title="Your Notes">
              <Row label="Note" value={booking.notes} last />
            </Section>
          ) : null}

          {(status === 'Cancelled' || status === 'Expired') && booking.cancelReason ? (
            <View className="mt-5">
              <Text className="text-red-700 font-extrabold text-[13px] mb-1">
                {status === 'Expired' ? 'No helper found' : 'Cancellation reason'}
              </Text>
              <Text className="text-red-600 font-semibold text-xs">{booking.cancelReason}</Text>
            </View>
          ) : null}

          {booking.rating ? (
            <Section title="Your Rating">
              <Row label="Rating" value={`${booking.rating} / 5`} last={!booking.review} />
              {booking.review ? <Row label="Review" value={booking.review} last /> : null}
            </Section>
          ) : null}
        </ScrollView>

        {actions ? <View className="px-5 pt-3 pb-4 border-t border-slate-100 bg-white">{actions}</View> : null}
      </SafeAreaView>
    </Modal>
  );
};

export default BookingDetailsModal;
