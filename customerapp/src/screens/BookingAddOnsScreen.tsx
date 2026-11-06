import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { BackButton } from '../components/BackButton';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import apiClient from '../api/client';
import { useAllSubServiceRows, resolveEffectivePricing, resolveDiscountedUnitPrice, resolveFeeAmount } from '../lib/subServiceCatalog';

// Add more services to a booking while the partner is on the job.
//
// What the partner on this job is registered to do can be added here: a
// request goes to them, and it joins the bill once they accept. Anything
// else is booked as its own booking in the usual way, and goes to another
// partner who does it.
//
// The price shown is worked out the same way the server works it out (the
// catalog price with its fees and GST); the server's figure is the one
// charged.

interface AddOn {
  id: string;
  name: string;
  quantity: number;
  totalAmount: number;
  paymentMethod: 'Wallet' | 'COD';
  status: 'Requested' | 'Accepted' | 'Declined' | 'Cancelled';
  note?: string | null;
}

interface Choice {
  key: string;
  subcategoryId: string;
  subService: string | null;
  name: string;
  unitPrice: number;
  pricing: any;
}

const money = (n: number) => `₹${Number(n || 0).toFixed(2)}`;
const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

// The same sum as the server's priceAddOn (backend/src/lib/addons.ts).
const totalFor = (choice: Choice, quantity: number) => {
  const base = round2(choice.unitPrice * quantity);
  const p = choice.pricing || {};
  const convenience = round2(resolveFeeAmount(p.convenienceRate, p.convenienceType, base));
  const platform = round2(resolveFeeAmount(p.platformFee, p.platformFeeType, base));
  const insurance = round2(resolveFeeAmount(p.insuranceFee, p.insuranceType, base));
  const gst = round2(resolveFeeAmount(p.gstRate, p.gstType, base + convenience + platform + insurance));
  return { base, fees: round2(convenience + platform + insurance + gst), total: round2(base + convenience + platform + insurance + gst) };
};

const STATUS: Record<AddOn['status'], { label: string; bg: string; text: string }> = {
  Requested: { label: 'Waiting for partner', bg: '#FEF3C7', text: '#B45309' },
  Accepted: { label: 'Accepted', bg: '#DCFCE7', text: '#15803D' },
  Declined: { label: 'Declined', bg: '#FEE2E2', text: '#B91C1C' },
  Cancelled: { label: 'Cancelled', bg: '#F1F5F9', text: '#64748B' },
};

export const BookingAddOnsScreen: React.FC<RootStackScreenProps<'BookingAddOns'>> = ({ route, navigation }) => {
  const { bookingId } = route.params;
  const { subcategories, loadAllSubcategories, walletBalance, loadBookings } = useStore(
    useShallow((state) => ({
      subcategories: state.subcategories,
      loadAllSubcategories: state.loadAllSubcategories,
      walletBalance: state.walletBalance,
      loadBookings: state.loadBookings,
    }))
  );
  const { rows: subServices } = useAllSubServiceRows();

  const [addOns, setAddOns] = useState<AddOn[]>([]);
  const [partnerServiceIds, setPartnerServiceIds] = useState<string[]>([]);
  const [canAdd, setCanAdd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Choice | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [payWith, setPayWith] = useState<'Wallet' | 'COD'>('Wallet');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get(`/bookings/${bookingId}/addons`);
      setAddOns(Array.isArray(res.data?.addOns) ? res.data.addOns : []);
      setPartnerServiceIds(Array.isArray(res.data?.partnerSubcategoryIds) ? res.data.partnerSubcategoryIds : []);
      setCanAdd(!!res.data?.canAdd);
    } catch (err) {
      console.warn('Failed to load add-ons:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (subcategories.length === 0) loadAllSubcategories().catch(() => {});
  }, []);

  // The partner's answer should show without the customer doing anything.
  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 8000);
      return () => clearInterval(timer);
    }, [load])
  );

  // Everything the partner on this job can be asked for: each option of
  // each of their services, or the service itself when it has no options.
  const partnerChoices = useMemo<Choice[]>(() => {
    const list: Choice[] = [];
    subcategories
      .filter((s: any) => partnerServiceIds.includes(s.id) && s.active !== false)
      .forEach((s: any) => {
        // Extras are added by sub-service, not by Service Option.
        const options = subServices.filter((row) => row.subcategoryId === s.id && !row.isServiceOption);
        if (options.length > 0) {
          options.forEach((row) => {
            const pricing = resolveEffectivePricing(row, s);
            const unitPrice = resolveDiscountedUnitPrice(pricing, 0);
            if (unitPrice > 0) list.push({ key: `${s.id}:${row.id}`, subcategoryId: s.id, subService: row.name, name: `${s.name} - ${row.name}`, unitPrice, pricing });
          });
        } else {
          const unitPrice = resolveDiscountedUnitPrice(s, 0);
          if (unitPrice > 0) list.push({ key: s.id, subcategoryId: s.id, subService: null, name: s.name, unitPrice, pricing: s });
        }
      });
    return list;
  }, [subcategories, subServices, partnerServiceIds]);

  // Services this partner does not do. Booked separately.
  const otherServices = useMemo(
    () => subcategories.filter((s: any) => !partnerServiceIds.includes(s.id) && s.active !== false),
    [subcategories, partnerServiceIds]
  );

  const q = search.trim().toLowerCase();
  const shownChoices = q ? partnerChoices.filter((c) => c.name.toLowerCase().includes(q)) : partnerChoices;
  const shownOthers = (q ? otherServices.filter((s: any) => String(s.name || '').toLowerCase().includes(q)) : otherServices).slice(0, q ? 30 : 12);

  const estimate = picked ? totalFor(picked, quantity) : null;

  const pick = (choice: Choice) => {
    setPicked(choice);
    setQuantity(1);
    setPayWith(walletBalance >= totalFor(choice, 1).total ? 'Wallet' : 'COD');
  };

  const send = async () => {
    if (!picked || !estimate) return;
    setSending(true);
    try {
      await apiClient.post(`/bookings/${bookingId}/addons`, {
        subcategoryId: picked.subcategoryId,
        subService: picked.subService || undefined,
        quantity,
        paymentMethod: payWith,
      });
      setPicked(null);
      await load();
      // The wallet balance and the booking total may both have changed.
      loadBookings().catch(() => {});
      Alert.alert('Request sent', 'Your partner will accept or decline it. It is added to your bill only once they accept.');
    } catch (err: any) {
      const data = err?.response?.data;
      if (data?.code === 'OTHER_PARTNER') {
        const subcategoryId = picked.subcategoryId;
        setPicked(null);
        Alert.alert('Another partner needed', 'Your partner does not do this service. You can book it separately and another partner will be assigned.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Book it', onPress: () => navigation.navigate('HouseWorkerDetails', { subcategoryId }) },
        ]);
      } else {
        Alert.alert('Could not add', data?.message || 'Please try again.');
      }
    } finally {
      setSending(false);
    }
  };

  const withdraw = (addOn: AddOn) => {
    Alert.alert('Withdraw this request?', addOn.paymentMethod === 'Wallet' ? `${money(addOn.totalAmount)} goes back to your wallet.` : undefined, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Withdraw',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.patch(`/bookings/${bookingId}/addons/${addOn.id}`, { action: 'cancel' });
          } catch (err: any) {
            Alert.alert('Could not withdraw', err?.response?.data?.message || 'Please try again.');
          }
          load();
        },
      },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top', 'left', 'right']}>
      <View className="flex-row items-center px-4 py-3 bg-white border-b border-slate-100">
        <BackButton onPress={() => navigation.goBack()} />
        <View className="ml-3 flex-1">
          <Text className="text-slate-900 font-extrabold text-[17px]">Add more services</Text>
          <Text className="text-slate-500 text-[11.5px]">Booking #{String(bookingId).slice(-6).toUpperCase()}</Text>
        </View>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center"><ActivityIndicator color="#083281" /></View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={['#083281']} />}
        >
          {/* What has been asked for so far */}
          {addOns.length > 0 && (
            <View className="mb-5">
              <Text className="text-slate-800 font-extrabold text-[15px] mb-2">Your add-ons</Text>
              {addOns.map((a) => (
                <View key={a.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 mb-2">
                  <View className="flex-row items-start justify-between">
                    <Text className="text-slate-800 font-bold text-[13.5px] flex-1 mr-2">{a.name}{a.quantity > 1 ? ` × ${a.quantity}` : ''}</Text>
                    <View style={{ backgroundColor: STATUS[a.status].bg }} className="px-2 py-0.5 rounded-full">
                      <Text style={{ color: STATUS[a.status].text }} className="text-[10.5px] font-bold">{STATUS[a.status].label}</Text>
                    </View>
                  </View>
                  <View className="flex-row items-center justify-between mt-1.5">
                    <Text className="text-slate-500 text-[12px]">
                      {money(a.totalAmount)} · {a.paymentMethod === 'Wallet' ? (a.status === 'Declined' || a.status === 'Cancelled' ? 'returned to wallet' : 'paid from wallet') : 'pay partner at the end'}
                    </Text>
                    {a.status === 'Requested' && (
                      <TouchableOpacity onPress={() => withdraw(a)} hitSlop={8}>
                        <Text className="text-red-500 font-bold text-[12px]">Withdraw</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}

          {!canAdd ? (
            <View className="bg-white rounded-2xl border border-slate-200 p-5 items-center">
              <LucideIcon name="Info" size={22} color="#64748B" />
              <Text className="text-slate-700 font-bold text-[13.5px] mt-2 text-center">Services can be added once a partner has taken the job, and until it is finished.</Text>
            </View>
          ) : (
            <>
              <View className="flex-row items-center bg-white rounded-xl border border-slate-200 px-3 mb-4">
                <LucideIcon name="Search" size={16} color="#94A3B8" />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search a service"
                  placeholderTextColor="#94A3B8"
                  className="flex-1 ml-2 py-2.5 text-[13.5px] text-slate-800"
                />
              </View>

              <Text className="text-slate-800 font-extrabold text-[15px]">Your partner can do these now</Text>
              <Text className="text-slate-500 text-[11.5px] mb-2">They accept or decline each one. Nothing is added to your bill until they accept.</Text>
              {shownChoices.length === 0 ? (
                <View className="bg-white rounded-2xl border border-slate-200 p-4 mb-5">
                  <Text className="text-slate-500 text-[12.5px]">{q ? 'Nothing your partner does matches that.' : 'Your partner has no other services with a fixed price to add.'}</Text>
                </View>
              ) : (
                <View className="mb-5">
                  {shownChoices.map((c) => (
                    <TouchableOpacity key={c.key} activeOpacity={0.85} onPress={() => pick(c)} className="bg-white rounded-2xl border border-slate-200 p-3.5 mb-2 flex-row items-center">
                      <View className="flex-1 mr-2">
                        <Text className="text-slate-800 font-bold text-[13.5px]">{c.name}</Text>
                        <Text className="text-slate-500 text-[12px] mt-0.5">{money(totalFor(c, 1).total)} incl. taxes and fees</Text>
                      </View>
                      <View className="bg-[#083281] rounded-full px-3 py-1.5 flex-row items-center">
                        <LucideIcon name="Plus" size={13} color="#FFFFFF" />
                        <Text className="text-white font-bold text-[12px] ml-1">Add</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <Text className="text-slate-800 font-extrabold text-[15px]">Other services</Text>
              <Text className="text-slate-500 text-[11.5px] mb-2">Your partner does not do these. Book one and another partner will be assigned.</Text>
              {shownOthers.length === 0 ? (
                <View className="bg-white rounded-2xl border border-slate-200 p-4">
                  <Text className="text-slate-500 text-[12.5px]">No other services match that.</Text>
                </View>
              ) : shownOthers.map((s: any) => (
                <TouchableOpacity key={s.id} activeOpacity={0.85} onPress={() => navigation.navigate('HouseWorkerDetails', { subcategoryId: s.id })} className="bg-white rounded-2xl border border-slate-200 p-3.5 mb-2 flex-row items-center">
                  <Text className="text-slate-800 font-bold text-[13.5px] flex-1 mr-2">{s.name}</Text>
                  <Text className="text-[#083281] font-bold text-[12px] mr-1">Book</Text>
                  <LucideIcon name="ChevronRight" size={15} color="#083281" />
                </TouchableOpacity>
              ))}
            </>
          )}
        </ScrollView>
      )}

      {/* Quantity and how to pay */}
      <Modal visible={!!picked} transparent animationType="slide" onRequestClose={() => setPicked(null)}>
        <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(15,23,42,0.45)' }}>
          {picked && estimate && (
            <SafeAreaView edges={['bottom']} className="bg-white rounded-t-3xl px-5 pt-5 pb-4">
              <View className="flex-row items-start justify-between mb-3">
                <Text className="text-slate-900 font-extrabold text-[16px] flex-1 mr-3">{picked.name}</Text>
                <TouchableOpacity onPress={() => setPicked(null)} hitSlop={10}><LucideIcon name="X" size={20} color="#64748B" /></TouchableOpacity>
              </View>

              <View className="flex-row items-center justify-between py-2">
                <Text className="text-slate-600 font-semibold text-[13px]">Quantity</Text>
                <View className="flex-row items-center">
                  <TouchableOpacity onPress={() => setQuantity((n) => Math.max(1, n - 1))} className="w-9 h-9 rounded-full border border-slate-300 items-center justify-center">
                    <LucideIcon name="Minus" size={15} color="#0F172A" />
                  </TouchableOpacity>
                  <Text className="text-slate-900 font-extrabold text-[15px] mx-4">{quantity}</Text>
                  <TouchableOpacity onPress={() => setQuantity((n) => Math.min(20, n + 1))} className="w-9 h-9 rounded-full border border-slate-300 items-center justify-center">
                    <LucideIcon name="Plus" size={15} color="#0F172A" />
                  </TouchableOpacity>
                </View>
              </View>

              <View className="bg-slate-50 rounded-2xl p-3.5 mt-2">
                <View className="flex-row justify-between"><Text className="text-slate-500 text-[12.5px]">Item total</Text><Text className="text-slate-700 text-[12.5px]">{money(estimate.base)}</Text></View>
                <View className="flex-row justify-between mt-1"><Text className="text-slate-500 text-[12.5px]">Taxes and fees</Text><Text className="text-slate-700 text-[12.5px]">{money(estimate.fees)}</Text></View>
                <View className="flex-row justify-between mt-2 pt-2 border-t border-slate-200"><Text className="text-slate-900 font-extrabold text-[14px]">Total</Text><Text className="text-slate-900 font-extrabold text-[14px]">{money(estimate.total)}</Text></View>
              </View>

              <Text className="text-slate-600 font-semibold text-[13px] mt-4 mb-2">How will you pay for it?</Text>
              {([
                { id: 'Wallet' as const, title: 'Wallet', sub: `Balance ${money(walletBalance)}. Taken now; returned at once if the partner declines.`, disabled: walletBalance < estimate.total },
                { id: 'COD' as const, title: 'Pay the partner at the end', sub: 'In cash or by UPI, when the job is finished.', disabled: false },
              ]).map((option) => (
                <TouchableOpacity
                  key={option.id}
                  activeOpacity={0.85}
                  disabled={option.disabled}
                  onPress={() => setPayWith(option.id)}
                  className={`flex-row items-center rounded-2xl border p-3.5 mb-2 ${payWith === option.id ? 'border-[#083281] bg-blue-50/40' : 'border-slate-200'} ${option.disabled ? 'opacity-50' : ''}`}
                >
                  <View className="flex-1 mr-3">
                    <Text className="text-slate-800 font-bold text-[13.5px]">{option.title}</Text>
                    <Text className="text-slate-500 text-[11.5px] mt-0.5">{option.disabled ? `Balance ${money(walletBalance)} is not enough.` : option.sub}</Text>
                  </View>
                  <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${payWith === option.id ? 'border-[#083281]' : 'border-slate-300'}`}>
                    {payWith === option.id && <View className="w-2.5 h-2.5 rounded-full bg-[#083281]" />}
                  </View>
                </TouchableOpacity>
              ))}

              <TouchableOpacity onPress={send} disabled={sending} activeOpacity={0.9} className="bg-[#083281] rounded-2xl py-3.5 items-center mt-2" style={{ opacity: sending ? 0.6 : 1 }}>
                {sending ? <ActivityIndicator color="#FFFFFF" /> : <Text className="text-white font-extrabold text-[14px]">Send request to partner</Text>}
              </TouchableOpacity>
            </SafeAreaView>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default BookingAddOnsScreen;
