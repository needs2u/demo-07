import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getPropertyImage } from '../utils/imageUtils';
import { pgApi, errorText, inr, monthLabel } from './pgApi';
import { Screen, Loading, Card, SectionTitle, Button, Stat, Empty, NAVY, NAVY_LIGHT, GREEN, RED, AMBER } from './components';

const ACTIONS = [
  { key: 'PgRooms', icon: 'business-outline', label: 'Floors & Rooms' },
  { key: 'PgTenants', icon: 'people-outline', label: 'Tenants' },
  { key: 'PgTenantForm', icon: 'person-add-outline', label: 'Add Tenant' },
  { key: 'PgAttendance', icon: 'checkbox-outline', label: 'Attendance', feature: 'attendance' },
  { key: 'PgPayments', icon: 'cash-outline', label: 'Rent Payments' },
  { key: 'PgExpenses', icon: 'receipt-outline', label: 'Expenses', feature: 'expenses' },
  { key: 'PgComplaints', icon: 'construct-outline', label: 'Complaints', feature: 'complaints' },
  { key: 'PgVisitors', icon: 'walk-outline', label: 'Visitors', feature: 'visitors' },
  { key: 'PgCashBook', icon: 'book-outline', label: 'Ledger Book', feature: 'ledger' },
  { key: 'PgReports', icon: 'bar-chart-outline', label: 'Reports', feature: 'ledger' },
  { key: 'PgTerms', icon: 'document-text-outline', label: 'Terms & Conditions', feature: 'terms' },
  { key: 'PgPlan', icon: 'ribbon-outline', label: 'Plan' },
];

// The PG Management plan in one line, at the top of the dashboard.
const PlanBanner = ({ access, onPress }) => {
  if (!access || access.state === 'free') return null;
  const ended = access.state === 'expired';
  const soon = !ended && access.daysLeft != null && access.daysLeft <= 7;
  const color = ended ? RED : soon ? AMBER : access.state === 'plan' ? GREEN : NAVY;
  const text = ended
    ? 'Plan ended · read-only. Renew to add or change anything.'
    : access.state === 'plan'
    ? `${access.planName} plan · ${access.daysLeft} day${access.daysLeft === 1 ? '' : 's'} left`
    : access.state === 'trial'
    ? `Free trial · ${access.daysLeft} day${access.daysLeft === 1 ? '' : 's'} left`
    : 'Free trial starts once approved';
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} className="flex-row items-center rounded-2xl px-3.5 py-3 mt-4 border" style={{ borderColor: color, backgroundColor: ended ? '#FEF2F2' : soon ? '#FFFBEB' : '#FFFFFF' }}>
      <Ionicons name={ended ? 'lock-closed' : access.state === 'plan' ? 'shield-checkmark' : 'gift'} size={20} color={color} />
      <Text className="text-[13px] font-semibold ml-2 flex-1" style={{ color }}>{text}</Text>
      <Text className="text-xs font-bold" style={{ color }}>{ended || soon || access.state === 'trial' ? 'Choose plan' : 'Details'}</Text>
      <Ionicons name="chevron-forward" size={16} color={color} />
    </TouchableOpacity>
  );
};

// One PG's home: occupancy, this month's rent and today at a glance, and the
// way into everything else. Opened from My Properties (a listing's PG) or
// from Profile → PG Management. The gear opens the PG's own details.
export default function PgDashboardScreen({ navigation, route }) {
  const { pgId, property: listing } = route.params || {};
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await pgApi.summary(pgId));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [pgId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const go = (screen) => navigation.navigate(screen, screen === 'PgTerms' ? { pgId, mode: 'owner' } : { pgId });
  const notInPlan = (label) => Alert.alert(`${label} is not in your plan`, 'Choose a plan that includes it.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'See plans', onPress: () => go('PgPlan') },
  ]);
  const image = getPropertyImage(listing || { images: data?.property?.image ? [data.property.image] : [], type: 'PG/Hostel' });

  if (!data) {
    return (
      <Screen title="PG Dashboard" onBack={() => navigation.goBack()}>
        {error ? <Empty icon="cloud-offline-outline" title="Could not load this PG" body={error} action={<Button title="Try again" onPress={load} />} /> : <Loading />}
      </Screen>
    );
  }

  const occupiedPct = data.beds ? Math.round((data.occupiedBeds / data.beds) * 100) : 0;

  return (
    <Screen
      title="PG Dashboard"
      onBack={() => navigation.goBack()}
      right={(
        <TouchableOpacity onPress={() => navigation.navigate('PgForm', { pgId })} hitSlop={10} accessibilityLabel="PG details">
          <Ionicons name="settings-outline" size={22} color={NAVY} />
        </TouchableOpacity>
      )}
    >
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}
      >
        <View style={{ height: 150 }}>
          <Image source={typeof image === 'string' ? { uri: image } : image} style={{ width: '100%', height: '100%' }} contentFit="cover" />
          <LinearGradient colors={['transparent', 'rgba(2,23,45,0.85)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 100 }} />
          <View style={{ position: 'absolute', left: 16, right: 16, bottom: 12 }}>
            <Text className="text-xl font-extrabold text-white" numberOfLines={1}>{data.property.title}</Text>
            <View className="flex-row items-center mt-0.5">
              <Ionicons name="location-outline" size={13} color="#E2E8F0" />
              <Text className="text-xs text-slate-200 ml-1" numberOfLines={1}>{data.property.location}</Text>
            </View>
          </View>
        </View>

        <View className="px-4">
          <PlanBanner access={data.access} onPress={() => go('PgPlan')} />
          {!data.setup ? (
            <Card className="mt-4 items-center py-6">
              <View style={{ backgroundColor: NAVY_LIGHT }} className="w-14 h-14 rounded-full items-center justify-center">
                <Ionicons name="business-outline" size={28} color={NAVY} />
              </View>
              <Text className="text-base font-bold text-slate-800 mt-3">Set up your PG</Text>
              <Text className="text-sm text-slate-500 text-center mt-1 mb-4">Add your floors and rooms once. Then add tenants, track rent, attendance and more.</Text>
              <Button title="Add floors & rooms" icon="add-circle-outline" onPress={() => go('PgSetup')} className="self-stretch" />
            </Card>
          ) : (
            <>
              <View className="flex-row mt-4" style={{ gap: 10 }}>
                <Stat icon="bed-outline" value={`${data.occupiedBeds}/${data.beds}`} label="Beds filled" onPress={() => go('PgRooms')} />
                <Stat icon="people-outline" value={data.tenants} label="Tenants" onPress={() => go('PgTenants')} />
              </View>
              <View className="flex-row mt-2.5" style={{ gap: 10 }}>
                <Stat icon="cash-outline" color={GREEN} value={inr(data.rent.receivedThisMonth)} label="Collected this month" onPress={() => go('PgPayments')} />
                <Stat icon="time-outline" color={data.rent.overdueCount ? RED : AMBER} value={inr(data.rent.pending)} label={data.rent.overdueCount ? `${data.rent.overdueCount} overdue` : 'Pending this month'} onPress={() => go('PgPayments')} />
              </View>

              <Card className="mt-2.5">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-bold text-slate-800">Occupancy</Text>
                  <Text className="text-sm font-bold" style={{ color: NAVY }}>{occupiedPct}%</Text>
                </View>
                <View className="h-2.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
                  <View style={{ width: `${occupiedPct}%`, backgroundColor: GREEN }} className="h-full rounded-full" />
                </View>
                <Text className="text-xs text-slate-500 mt-2">
                  {`${data.floors} floor${data.floors === 1 ? '' : 's'} · ${data.rooms} rooms · ${data.vacantBeds} vacant bed${data.vacantBeds === 1 ? '' : 's'}${data.onNotice ? ` · ${data.onNotice} on notice` : ''}`}
                </Text>
                {data.sharing.length ? (
                  <View className="flex-row flex-wrap mt-3" style={{ gap: 6 }}>
                    {data.sharing.map((s) => (
                      <View key={s.sharing} style={{ backgroundColor: NAVY_LIGHT }} className="px-2.5 py-1 rounded-lg">
                        <Text style={{ color: NAVY }} className="text-xs font-semibold">{`${s.sharing} sharing: ${s.rooms} room${s.rooms === 1 ? '' : 's'}`}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Card>

              {data.access?.features?.attendance === false ? null : (
              <Card className="mt-2.5" onPress={() => go('PgAttendance')}>
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-sm font-bold text-slate-800">Today</Text>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </View>
                <View className="flex-row">
                  {[
                    ['Present', data.attendanceToday.present, GREEN],
                    ['Absent', data.attendanceToday.absent, RED],
                    ['On leave', data.attendanceToday.leave, AMBER],
                    ['Not marked', data.attendanceToday.unmarked, '#64748B'],
                  ].map(([label, n, color]) => (
                    <View key={label} className="flex-1 items-center">
                      <Text style={{ color }} className="text-lg font-extrabold">{n}</Text>
                      <Text className="text-[11px] text-slate-500">{label}</Text>
                    </View>
                  ))}
                </View>
                {data.openComplaints || data.visitorsInside ? (
                  <Text className="text-xs text-slate-500 mt-3">
                    {[data.openComplaints ? `${data.openComplaints} open complaint${data.openComplaints === 1 ? '' : 's'}` : null, data.visitorsInside ? `${data.visitorsInside} visitor${data.visitorsInside === 1 ? '' : 's'} inside` : null].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
              </Card>
              )}
            </>
          )}

          <SectionTitle>Quick actions</SectionTitle>
          <View className="flex-row flex-wrap" style={{ marginHorizontal: -5 }}>
            {ACTIONS.map((a) => {
              const locked = !data.setup && a.key !== 'PgRooms' && a.key !== 'PgTerms' && a.key !== 'PgPlan';
              // Not in this PG's plan: shown with a lock, and says so.
              const offPlan = !!a.feature && data.access?.features?.[a.feature] === false;
              return (
                <View key={a.key} style={{ width: '33.333%', padding: 5 }}>
                  <TouchableOpacity
                    disabled={locked}
                    onPress={() => (offPlan ? notInPlan(a.label) : go(a.key))}
                    activeOpacity={0.75}
                    className="bg-white rounded-2xl border border-slate-200 items-center py-4 px-1"
                    style={{ opacity: locked ? 0.4 : offPlan ? 0.55 : 1 }}
                  >
                    <View style={{ backgroundColor: NAVY_LIGHT }} className="w-11 h-11 rounded-full items-center justify-center">
                      <Ionicons name={a.icon} size={21} color={NAVY} />
                      {offPlan ? (
                        <View style={{ position: 'absolute', right: -4, bottom: -4, backgroundColor: '#FFFFFF', borderRadius: 10, padding: 2 }}>
                          <Ionicons name="lock-closed" size={12} color="#64748B" />
                        </View>
                      ) : null}
                    </View>
                    <Text className="text-xs font-semibold text-slate-700 mt-2 text-center" numberOfLines={1}>{a.label}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>

          {data.plan ? (
            <Text className="text-xs text-slate-400 text-center mt-4">
              {`${data.plan.name} plan${data.plan.maxRooms || data.plan.maxBeds ? `: up to ${[data.plan.maxRooms ? `${data.plan.maxRooms} rooms` : null, data.plan.maxBeds ? `${data.plan.maxBeds} beds` : null].filter(Boolean).join(' and ')}` : ''}`}
            </Text>
          ) : null}
          <Text className="text-xs text-slate-400 text-center mt-1">{`Rent figures are for ${monthLabel(data.rent.month)}.`}</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
