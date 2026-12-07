import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Alert, DeviceEventEmitter, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, errorText, inr, dayLabel } from './pgApi';
import { Screen, Loading, Card, SectionTitle, Button, Empty, NAVY, NAVY_LIGHT, GREEN, RED, AMBER } from './components';

// Alert does nothing on web (react-native-web), so use the browser's own there.
const say = (title, message, onOk) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}

${message}`);
    onOk?.();
  } else {
    Alert.alert(title, message, onOk ? [{ text: 'OK', onPress: onOk }] : undefined);
  }
};
const ask = (title, message, okText, onOk) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}

${message}`)) onOk();
  } else {
    Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: okText, onPress: onOk }]);
  }
};

// A PG's PG Management plan: opened from My Properties (PG Management button)
// or Profile → PG Management before it is on, and from PG Dashboard → Plan
// after. Shows the trial or plan (or ended and read-only), how much of it is
// used, and the plans to buy. PG Management is switched on here: by starting
// the free trial (once per PG) or paying for a plan. Payment is only in the app.

const daysText = (days) => (days % 365 === 0 ? `${days / 365} year${days === 365 ? '' : 's'}`
  : days % 30 === 0 ? `${days / 30} month${days === 30 ? '' : 's'}`
  : `${days} day${days === 1 ? '' : 's'}`);

const limitsText = (l) => {
  const parts = [
    l.maxTenants ? `${l.maxTenants} tenants` : null,
    l.maxRooms ? `${l.maxRooms} rooms` : null,
    l.maxBeds ? `${l.maxBeds} beds` : null,
  ].filter(Boolean);
  return parts.length ? `Up to ${parts.join(', ')}` : 'Unlimited tenants, rooms and beds';
};

const STATE = {
  plan: { icon: 'shield-checkmark', color: GREEN, bg: '#ECFDF5' },
  trial: { icon: 'gift', color: NAVY, bg: NAVY_LIGHT },
  expired: { icon: 'lock-closed', color: RED, bg: '#FEF2F2' },
  free: { icon: 'checkmark-circle', color: GREEN, bg: '#ECFDF5' },
  pending: { icon: 'time', color: AMBER, bg: '#FFFBEB' },
};

const UsageBar = ({ label, used, max }) => {
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  const full = max && used >= max;
  return (
    <View className="mb-3">
      <View className="flex-row justify-between mb-1">
        <Text className="text-xs font-semibold text-slate-600">{label}</Text>
        <Text className="text-xs font-bold" style={{ color: full ? RED : '#334155' }}>{max ? `${used} of ${max}` : `${used} · no limit`}</Text>
      </View>
      <View className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <View style={{ width: max ? `${pct}%` : '100%', backgroundColor: max ? (full ? RED : pct > 80 ? AMBER : GREEN) : '#CBD5E1' }} className="h-full rounded-full" />
      </View>
    </View>
  );
};

export default function PgPlanScreen({ navigation, route }) {
  const { pgId } = route.params || {};
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [paying, setPaying] = useState(null);
  const [starting, setStarting] = useState(false);
  const [testPaying, setTestPaying] = useState(null);
  const subs = useRef([]);

  const load = useCallback(async () => {
    try {
      setData(await pgApi.plan(pgId));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [pgId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => () => subs.current.forEach((s) => s.remove()), []);

  const pay = (plan) => {
    if (!data.onlinePayment) {
      say('Online payment is not available', 'Payments cannot be taken right now. Please try again later, or contact Needs2U support.');
      return;
    }
    const key = `pgplan_${pgId}_${Date.now()}`;
    const clear = () => { subs.current.forEach((s) => s.remove()); subs.current = []; };
    clear();
    setPaying(plan.id);
    subs.current = [
      DeviceEventEmitter.addListener(`PAYMENT_SUCCESS_${key}`, async (proof) => {
        clear();
        try {
          await pgApi.confirmPlanPayment({ pgId, planId: plan.id, orderId: proof?.orderId, paymentId: proof?.paymentId, signature: proof?.signature });
          say('Plan active', `Thank you. Your ${plan.name} plan is active.`, () => navigation.replace('PgDashboard', { pgId }));
        } catch (e) {
          say('Payment received', `${errorText(e)} If the plan does not show in a minute, please contact support.`);
        } finally {
          setPaying(null);
          load();
        }
      }),
      DeviceEventEmitter.addListener(`PAYMENT_FAILED_${key}`, () => { clear(); setPaying(null); }),
      DeviceEventEmitter.addListener(`PAYMENT_CANCELLED_${key}`, () => { clear(); setPaying(null); }),
    ];
    navigation.navigate('PaymentCheckout', { amount: Math.round(plan.charges.total * 100), bookingId: key, pgId, pgPlanId: plan.id });
  };

  // Local development only: the backend offers it when Razorpay is not set up.
  const testPay = (plan) => ask(
    'Test payment',
    `Local testing only: start the ${plan.name} plan as if ${inr(plan.charges.total)} was paid. No money is taken.`,
    'Pay (test)',
    async () => {
      setTestPaying(plan.id);
      try {
        await pgApi.testPay(pgId, plan.id);
        say('Plan active', `Test payment done. Your ${plan.name} plan is active.`, () => navigation.replace('PgDashboard', { pgId }));
      } catch (e) {
        say('Test payment failed', errorText(e));
      } finally {
        setTestPaying(null);
        load();
      }
    },
  );

  const startTrial = () => ask(
    'Start free trial?',
    `Use all of PG Management free for ${data.trialDays} days. You can choose a plan any time. The free trial can be used once for this PG.`,
    'Start',
    async () => {
      setStarting(true);
      try {
        await pgApi.startTrial(pgId);
        navigation.replace('PgDashboard', { pgId });
      } catch (e) {
        say('Could not start the trial', errorText(e));
        load();
      } finally {
        setStarting(false);
      }
    },
  );

  if (!data) {
    return (
      <Screen title="PG Management Plan" onBack={() => navigation.goBack()}>
        {error ? <Empty icon="cloud-offline-outline" title="Could not load your plan" body={error} action={<Button title="Try again" onPress={load} />} /> : <Loading />}
      </Screen>
    );
  }

  const { access, usage, features, plans } = data;
  const look = STATE[access.state] || STATE.trial;
  const title = access.state === 'plan' ? `${access.planName} plan`
    : access.state === 'trial' ? 'Free trial'
    : access.state === 'expired' ? 'Plan ended'
    : access.state === 'pending' ? 'PG Management is not on yet'
    : 'All included';
  const subtitle = access.state === 'plan' || access.state === 'trial'
    ? `${access.daysLeft} day${access.daysLeft === 1 ? '' : 's'} left · till ${dayLabel(access.endsAt)}`
    : access.state === 'expired'
    ? `Ended ${dayLabel(access.endsAt)}. Your PG is read-only: you can see everything but cannot add or change anything until you renew. Nothing has been deleted.`
    : access.state === 'pending'
    ? (data.trialAvailable ? `Start your ${data.trialDays}-day free trial, or choose a plan below and pay in the app.` : 'Choose a plan below and pay in the app to start.')
    : 'Needs2U is not charging for PG Management right now.';
  const revoked = data.pg.approvalStatus === 'revoked';
  const canPay = !revoked;
  const isOn = data.pg.approvalStatus === 'approved';

  return (
    <Screen title="PG Management Plan" onBack={() => navigation.goBack()}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}
      >
        <Text className="text-xs text-slate-500 mb-2" numberOfLines={1}>{data.pg.name}</Text>
        <View style={{ backgroundColor: look.bg, borderColor: look.color }} className="rounded-2xl p-4 border">
          <View className="flex-row items-center">
            <Ionicons name={look.icon} size={26} color={look.color} />
            <Text style={{ color: look.color }} className="text-lg font-extrabold ml-2 flex-1">{title}</Text>
          </View>
          <Text className="text-sm text-slate-700 mt-1.5">{subtitle}</Text>
          {access.next ? (
            <Text className="text-xs text-slate-600 mt-2">{`Next: ${access.next.planName} from ${dayLabel(access.next.startsAt)} till ${dayLabel(access.next.endsAt)}`}</Text>
          ) : null}
          {revoked ? <Text className="text-xs mt-2" style={{ color: RED }}>PG Management for this PG has been switched off by Needs2U. Please contact support.</Text> : null}
        </View>

        {data.trialAvailable ? (
          <Card className="mt-3">
            <View className="flex-row items-center">
              <View style={{ backgroundColor: NAVY_LIGHT }} className="w-11 h-11 rounded-full items-center justify-center">
                <Ionicons name="gift-outline" size={22} color={NAVY} />
              </View>
              <View className="flex-1 ml-3">
                <Text className="text-[15px] font-extrabold text-slate-800">{data.required ? `Try free for ${data.trialDays} days` : 'Free right now'}</Text>
                <Text className="text-xs text-slate-500 mt-0.5">{data.required ? 'Everything included. No payment needed to start.' : 'Needs2U is not charging for PG Management at the moment.'}</Text>
              </View>
            </View>
            <Button title={data.required ? 'Start free trial' : 'Start using PG Management'} icon="play-circle-outline" className="mt-3" loading={starting} onPress={startTrial} />
          </Card>
        ) : null}

        {isOn && !access.readOnly ? (
          <Button title="Open PG Management" icon="business-outline" variant="outline" className="mt-3" onPress={() => navigation.replace('PgDashboard', { pgId })} />
        ) : null}

        {access.state !== 'free' ? (
          <Card className="mt-3">
            <Text className="text-sm font-bold text-slate-800 mb-3">Your PG</Text>
            <UsageBar label="Tenants staying" used={usage.tenants} max={access.state === 'expired' ? null : access.limits.maxTenants} />
            <UsageBar label="Rooms" used={usage.rooms} max={access.state === 'expired' ? null : access.limits.maxRooms} />
            <UsageBar label="Beds" used={usage.beds} max={access.state === 'expired' ? null : access.limits.maxBeds} />
            {access.state === 'plan' ? (
              <View className="flex-row flex-wrap mt-1" style={{ gap: 6 }}>
                {features.map((f) => {
                  const on = access.features[f.key] !== false;
                  return (
                    <View key={f.key} className="flex-row items-center px-2 py-1 rounded-lg" style={{ backgroundColor: on ? '#ECFDF5' : '#F1F5F9' }}>
                      <Ionicons name={on ? 'checkmark' : 'close'} size={12} color={on ? GREEN : '#94A3B8'} />
                      <Text className="text-[11px] ml-1" style={{ color: on ? '#166534' : '#94A3B8' }}>{f.label}</Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </Card>
        ) : null}

        {data.required ? (
          <>
            <SectionTitle>{access.state === 'plan' ? 'Renew or change plan' : 'Choose a plan'}</SectionTitle>
            {plans.length === 0 ? (
              <Card><Text className="text-sm text-slate-500">No plans are listed right now. Ask for one below and Needs2U will set it up for you.</Text></Card>
            ) : plans.map((plan) => {
              const off = features.filter((f) => plan.features[f.key] === false);
              const current = access.state === 'plan' && access.planName === plan.name;
              return (
                <View key={plan.id} className="bg-white rounded-2xl border border-slate-200 mb-3 overflow-hidden">
                  <View style={{ height: 4, backgroundColor: plan.color || NAVY }} />
                  <View className="p-4">
                    <View className="flex-row items-start">
                      <View className="flex-1 pr-2">
                        <View className="flex-row items-center">
                          <Text className="text-base font-extrabold text-slate-800">{plan.name}</Text>
                          {current ? <View className="ml-2 px-2 py-0.5 rounded-full" style={{ backgroundColor: '#ECFDF5' }}><Text className="text-[10px] font-bold" style={{ color: GREEN }}>CURRENT</Text></View> : null}
                        </View>
                        {plan.description ? <Text className="text-xs text-slate-500 mt-0.5">{plan.description}</Text> : null}
                      </View>
                      <View className="items-end">
                        <Text style={{ color: NAVY }} className="text-lg font-extrabold">{inr(plan.charges.total)}</Text>
                        <Text className="text-[11px] text-slate-500">{`for ${daysText(plan.durationDays)}`}</Text>
                      </View>
                    </View>
                    <View className="mt-3" style={{ gap: 4 }}>
                      <View className="flex-row items-center"><Ionicons name="people-outline" size={14} color="#475569" /><Text className="text-xs text-slate-600 ml-1.5">{limitsText(plan)}</Text></View>
                      <View className="flex-row items-center"><Ionicons name="calendar-outline" size={14} color="#475569" /><Text className="text-xs text-slate-600 ml-1.5">{`${plan.durationDays} days`}</Text></View>
                      <View className="flex-row items-start">
                        <Ionicons name="checkmark-done-outline" size={14} color="#475569" style={{ marginTop: 1 }} />
                        <Text className="text-xs text-slate-600 ml-1.5 flex-1">{off.length ? `Everything except ${off.map((f) => f.label.toLowerCase()).join(', ')}` : 'Everything included'}</Text>
                      </View>
                      <Text className="text-[11px] text-slate-400">{`${inr(plan.price)} + ${data.gstPercent}% GST`}</Text>
                    </View>
                    {plan.tooSmall ? <Text className="text-xs mt-2" style={{ color: RED }}>{`${plan.tooSmall} (${usage.tenants} tenants, ${usage.rooms} rooms, ${usage.beds} beds).`}</Text> : null}
                    <Button
                      title={current ? `Renew · ${inr(plan.charges.total)}` : `Pay ${inr(plan.charges.total)}`}
                      icon="card-outline"
                      className="mt-3"
                      disabled={!canPay || plan.price <= 0 || !!plan.tooSmall || !!paying}
                      loading={paying === plan.id}
                      onPress={() => pay(plan)}
                    />
                    {data.testPayment && !data.onlinePayment ? (
                      <Button
                        title="Test payment (local)"
                        icon="flask-outline"
                        variant="outline"
                        className="mt-2"
                        disabled={!canPay || plan.price <= 0 || !!plan.tooSmall || !!paying || !!testPaying}
                        loading={testPaying === plan.id}
                        onPress={() => testPay(plan)}
                      />
                    ) : null}
                  </View>
                </View>
              );
            })}

            {!data.onlinePayment ? <Text className="text-xs text-slate-400 mt-1 text-center">{data.testPayment ? 'Local testing: Razorpay is not set up here, so use Test payment. It does not show on the live app.' : 'Online payment is not available right now. Please try again later.'}</Text> : null}
          </>
        ) : null}

        {data.subscriptions.length ? (
          <>
            <SectionTitle>Plan history</SectionTitle>
            {data.subscriptions.map((s) => (
              <Card key={s.id} className="mb-2">
                <View className="flex-row justify-between">
                  <Text className="text-sm font-semibold text-slate-800 flex-1">{s.planName}</Text>
                  <Text className="text-xs font-semibold" style={{ color: s.status === 'Active' ? GREEN : s.status === 'Upcoming' ? NAVY : '#64748B' }}>{s.status}</Text>
                </View>
                <Text className="text-xs text-slate-500 mt-0.5">{`${dayLabel(s.startsAt)} – ${dayLabel(s.endsAt)} · ${limitsText(s)}`}</Text>
                {s.amountPaid ? <Text className="text-xs text-slate-500">{`Paid ${inr(s.amountPaid)}${s.paymentMethod ? ` · ${s.paymentMethod}` : ''}`}</Text> : null}
              </Card>
            ))}
          </>
        ) : null}
      </ScrollView>

    </Screen>
  );
}
