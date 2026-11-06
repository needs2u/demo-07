import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import apiClient from '../../api/client';
import { BackButton } from '../../components/BackButton';
import PrimaryButton from './components/PrimaryButton';
import { PlanChoice } from './components/ListingCostCard';
import { dateText, inr, occupancyTotals, payForListing, planEnded, rentalCostsApi } from './utils/rentalCosts';

const SHARING_SIZES = [1, 2, 3, 4, 5, 6];

const Stepper = ({ label, value, onChange, max }) => (
  <View className="flex-1 items-center">
    <Text className="text-[11px] text-text-secondary mb-1.5">{label}</Text>
    <View className="flex-row items-center">
      <TouchableOpacity
        onPress={() => onChange(Math.max(0, value - 1))}
        disabled={value <= 0}
        className={`w-9 h-9 rounded-lg items-center justify-center ${value <= 0 ? 'bg-gray-50' : 'bg-primary-light'}`}
      >
        <Ionicons name="remove" size={18} color={value <= 0 ? '#D1D5DB' : '#083281'} />
      </TouchableOpacity>
      <Text className="text-base font-bold text-text-primary mx-3 min-w-[24px] text-center">{value}</Text>
      <TouchableOpacity
        onPress={() => onChange(max === undefined ? value + 1 : Math.min(max, value + 1))}
        disabled={max !== undefined && value >= max}
        className={`w-9 h-9 rounded-lg items-center justify-center ${max !== undefined && value >= max ? 'bg-gray-50' : 'bg-primary-light'}`}
      >
        <Ionicons name="add" size={18} color={max !== undefined && value >= max ? '#D1D5DB' : '#083281'} />
      </TouchableOpacity>
    </View>
  </View>
);

// A PG or coliving owner's plan and vacancies: choosing or renewing a plan (paid
// in the app), and keeping rooms and vacant beds up to date, which buyers see.
export default function RentalsVacancyScreen({ navigation, route }) {
  const propertyId = route.params?.propertyId;
  const [property, setProperty] = useState(null);
  const [quote, setQuote] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paying, setPaying] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await apiClient.get(`/properties/${propertyId}`);
      setProperty(data);
      setRows(SHARING_SIZES.map((sharing) => {
        const saved = (data.occupancy || []).find((r) => r.sharing === sharing);
        return { sharing, rooms: saved?.rooms || 0, vacantBeds: saved?.vacantBeds || 0 };
      }));
      setQuote(await rentalCostsApi.quote(data));
    } catch (error) {
      console.warn('Failed to load the listing plan:', error?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [propertyId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const sub = property?.subscription;
  const planRunning = !!property?.rentalSubscriptionId && !planEnded(property);
  const totals = occupancyTotals(rows);
  const changed = JSON.stringify(rows.filter((r) => r.rooms > 0)) !== JSON.stringify((property?.occupancy || []).map(({ sharing, rooms, vacantBeds }) => ({ sharing, rooms, vacantBeds })));

  const setRow = (sharing, update) => setRows((prev) => prev.map((row) => {
    if (row.sharing !== sharing) return row;
    const next = { ...row, ...update };
    // Vacant beds cannot be more than the beds there are; new rooms start empty.
    if (update.rooms !== undefined && update.rooms > row.rooms) next.vacantBeds = row.vacantBeds + (update.rooms - row.rooms) * sharing;
    next.vacantBeds = Math.min(next.vacantBeds, next.rooms * sharing);
    return next;
  }));

  const save = async () => {
    setSaving(true);
    try {
      await rentalCostsApi.saveVacancy(propertyId, rows.filter((r) => r.rooms > 0));
      Alert.alert('Saved', 'Buyers now see your vacant beds.');
      await load();
    } catch (error) {
      Alert.alert('Could not save', error?.response?.data?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const pay = async (plan) => {
    setPaying(plan.id);
    const result = await payForListing(navigation, { propertyId, planId: plan.id, amount: plan.charges.total });
    setPaying(null);
    if (result.paid) {
      Alert.alert('Payment received', `Your ${plan.name} plan is active.`);
    } else if (result.message) {
      Alert.alert('Payment', result.message);
    }
    load();
  };

  const choosePlan = (plan) => {
    const current = planRunning ? sub?.plan : null;
    const message = current && current.id === plan.id
      ? `Adds ${plan.durationDays} days after your plan ends on ${dateText(sub.endsAt)}.`
      : current
        ? `Your ${current.name} plan (until ${dateText(sub.endsAt)}) ends now and ${plan.name} starts. What is left of it is not refunded.`
        : `${plan.name} starts as soon as you pay and runs for ${plan.durationDays} days.`;
    Alert.alert(plan.name, `${message}\n\nYou pay ${inr(plan.charges.total)}, including GST.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Pay', onPress: () => pay(plan) },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <View className="flex-row items-center px-5 py-4 border-b border-gray-100 bg-white">
        <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 12 }} />
        <Text className="text-lg font-bold text-text-primary flex-1" numberOfLines={1}>Plan and vacancy</Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center"><ActivityIndicator color="#083281" /></View>
      ) : !property ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-sm text-text-secondary text-center">Could not load this listing. Please go back and try again.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#083281" />}
        >
          <Text className="text-base font-bold text-text-primary" numberOfLines={2}>{property.title}</Text>

          <View className="bg-white rounded-2xl border border-gray-100 p-4 mt-3">
            <Text className="text-xs text-text-secondary font-semibold">Current plan</Text>
            {planRunning ? (
              <>
                <Text className="text-lg font-bold text-text-primary mt-0.5">{sub?.plan?.name}</Text>
                <Text className="text-xs text-text-secondary mt-0.5">{`Until ${dateText(sub?.endsAt)}`}</Text>
              </>
            ) : property.rentalSubscriptionId ? (
              <>
                <Text className="text-lg font-bold text-text-primary mt-0.5">{sub?.plan?.name || 'Plan'} has ended</Text>
                <Text className="text-xs text-red-600 mt-0.5">Buyers cannot see this property until you choose a plan.</Text>
              </>
            ) : property.listingPayment === 'Pending' ? (
              <>
                <Text className="text-lg font-bold text-text-primary mt-0.5">Not paid yet</Text>
                <Text className="text-xs text-red-600 mt-0.5">Pay for a plan to send this property for review.</Text>
              </>
            ) : (
              <>
                <Text className="text-lg font-bold text-text-primary mt-0.5">No plan</Text>
                <Text className="text-xs text-text-secondary mt-0.5">This property stays listed for free. A plan lets you keep your vacant beds up to date.</Text>
              </>
            )}
          </View>

          {planRunning ? (
            <View className="mt-5">
              <Text className="text-sm font-bold text-text-primary mb-1">Rooms and vacant beds</Text>
              <Text className="text-xs text-text-secondary mb-3">
                {`${totals.rooms} rooms, ${totals.beds} beds, ${totals.vacantBeds} vacant.${sub?.plan?.maxRooms || sub?.plan?.maxBeds ? ` Your plan allows ${[sub.plan.maxRooms ? `${sub.plan.maxRooms} rooms` : null, sub.plan.maxBeds ? `${sub.plan.maxBeds} beds` : null].filter(Boolean).join(' and ')}.` : ''}`}
              </Text>
              {rows.map((row) => (
                <View key={row.sharing} className="bg-white rounded-xl border border-gray-100 p-3 mb-2.5">
                  <Text className="text-sm font-bold text-text-primary mb-2">{`${row.sharing}-sharing rooms`}</Text>
                  <View className="flex-row">
                    <Stepper label="Rooms" value={row.rooms} onChange={(rooms) => setRow(row.sharing, { rooms })} />
                    <Stepper label="Vacant beds" value={row.vacantBeds} max={row.rooms * row.sharing} onChange={(vacantBeds) => setRow(row.sharing, { vacantBeds })} />
                  </View>
                </View>
              ))}
              <View className="mt-1">
                <PrimaryButton title="Save" onPress={save} loading={saving} disabled={!changed || totals.rooms === 0} />
              </View>
            </View>
          ) : null}

          {quote?.mode === 'plan' ? (
            <View className="mt-6">
              <Text className="text-sm font-bold text-text-primary mb-1">{planRunning ? 'Renew or change plan' : 'Choose a plan'}</Text>
              <Text className="text-xs text-text-secondary mb-3">Paid in the app. Your vacant beds show to buyers while a plan runs.</Text>
              {quote.plans.map((plan) => (
                <PlanChoice
                  key={plan.id}
                  plan={plan}
                  selected={paying === plan.id}
                  onPress={() => choosePlan(plan)}
                  roomsAndBeds={`${quote.rooms} rooms and ${quote.beds} beds`}
                />
              ))}
            </View>
          ) : !planRunning ? (
            <Text className="text-sm text-text-secondary mt-6 text-center">Plans for this property are coming soon.</Text>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
