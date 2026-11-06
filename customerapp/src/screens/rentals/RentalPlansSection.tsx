import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useStore } from '../../store/useStore';
import { B, Empty, Loading, PrimaryButton, SectionHeader, Tx, ui, shortDate } from '../b2b/b2bUi';
import { FieldLabel, PlanRequestSheet, PlanRequestValues, REQUEST_STATUS, isOpenRequest } from '../PlanRequestSheet';
import { dateText, inr, lengthText, planLimitText, rentalCostsApi } from './utils/rentalCosts';

type RequestForm = PlanRequestValues & { plan: any; flats: string };

const PlanCard: React.FC<{ plan: any; action?: React.ReactNode }> = ({ plan, action }) => (
  <View style={{ backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: B.border, marginBottom: 12, overflow: 'hidden' }}>
    <View style={{ height: 6, backgroundColor: plan.color }} />
    <View style={{ padding: 16 }}>
      <Text style={{ color: B.text, fontWeight: '800', fontSize: 18 }}>{plan.name}</Text>
      {plan.description ? <Tx style={{ color: B.muted, fontSize: 13, marginTop: 2 }}>{plan.description}</Tx> : null}
      <Text style={{ marginTop: 10 }}>
        <Text style={{ color: B.text, fontWeight: '800', fontSize: 24 }}>{inr(plan.charges.total)}</Text>
        <Text style={{ color: B.muted, fontSize: 13 }}>{` / ${lengthText(plan.durationDays)}`}</Text>
      </Text>
      <Tx style={{ color: B.muted, fontSize: 12, marginTop: 3 }}>{`${inr(plan.charges.amount)} + ${inr(plan.charges.gstAmount)} GST (${plan.charges.gstPercent}%)`}</Tx>
      <Tx style={{ color: B.text, fontSize: 13.5, fontWeight: '600', marginTop: 10 }}>{planLimitText(plan)}</Tx>
      {action}
    </View>
  </View>
);

// The Rentals part of Profile > Subscriptions: what it costs to list a property
// and the plans there are. Plans for many flats are only shown here, with a form
// to admin, who assigns them and tracks the payment outside the app.
export default function RentalPlansSection({ navigation, refreshKey }: { navigation: any; refreshKey: number }) {
  const user = useStore((state) => state.user);
  const [catalog, setCatalog] = useState<any | null>(null);
  const [mine, setMine] = useState<{ subscriptions: any[]; requests: any[] }>({ subscriptions: [], requests: [] });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<RequestForm | null>(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const [all, own] = await Promise.all([
        rentalCostsApi.all(),
        rentalCostsApi.mine().catch(() => ({ subscriptions: [], requests: [] })),
      ]);
      setCatalog(all);
      setMine(own);
    } catch (error: any) {
      console.warn('Failed to load rental plans:', error?.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { if (refreshKey > 0) load(); }, [refreshKey, load]);

  const plans: any[] = catalog?.plans || [];
  const flatPlans = plans.filter((p) => !p.paidInApp);
  const pgPlans = plans.filter((p) => p.propertyType === 'PG/Hostel');
  const colivingPlans = plans.filter((p) => p.propertyType === 'Coliving');
  const pricedTypes = (catalog?.costs || []).filter((c: any) => c.bands.some((b: any) => b.price > 0 || b.minimum > 0));

  const alreadyAsked = (planId: string) => mine.requests.some((r) => r.planId === planId && isOpenRequest(r));

  const sendRequest = async () => {
    if (!form) return;
    if (form.name.trim().length < 2) {
      Alert.alert('Your name', 'Please enter your name.');
      return;
    }
    if (form.phone.replace(/\D/g, '').length < 10) {
      Alert.alert('Phone number', 'Please enter a phone number we can call you on.');
      return;
    }
    setSending(true);
    try {
      await rentalCostsApi.requestPlan({
        planId: form.plan.id,
        contactName: form.name.trim(),
        contactPhone: form.phone.trim(),
        contactEmail: form.email.trim(),
        flats: form.flats,
        message: form.message.trim(),
      });
      const sent = form;
      setForm(null);
      Alert.alert('Request sent', `Our team will call you on ${sent.phone.trim()} about the ${sent.plan.name} plan.`);
      load();
    } catch (error: any) {
      Alert.alert('Could not send your request', error?.response?.data?.message || 'Please try again.');
    } finally {
      setSending(false);
    }
  };

  if (loading) return <Loading />;
  if (plans.length === 0 && pricedTypes.length === 0 && mine.subscriptions.length === 0) {
    return <Empty icon="Home" title="Rental plans are coming soon" subtitle="You can keep posting properties in the meantime." />;
  }

  const inAppAction = (label: string, type: string) => (
    <PrimaryButton label={label} variant="outline" style={{ marginTop: 14 }} onPress={() => navigation.navigate('RentalsPost', { type })} />
  );

  return (
    <View>
      {mine.subscriptions.length > 0 ? (
        <View style={{ marginBottom: 18 }}>
          <SectionHeader title="Your rental plans" />
          {mine.subscriptions.map((sub) => (
            <View key={sub.id} style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 12, marginBottom: 8 }}>
              <Text style={{ color: B.text, fontWeight: '700', fontSize: 14 }}>{sub.plan.name}</Text>
              <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }}>
                {`Until ${dateText(sub.endsAt)}${sub.plan.paidInApp ? '' : ` · ${sub.flatsUsed}${sub.plan.maxFlats ? ` of ${sub.plan.maxFlats}` : ''} flats posted`}`}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {mine.requests.length > 0 ? (
        <View style={{ marginBottom: 18 }}>
          <SectionHeader title="Your requests" />
          {mine.requests.slice(0, 5).map((request) => {
            const status = REQUEST_STATUS[request.status] || REQUEST_STATUS.New;
            return (
              <View key={request.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 12, marginBottom: 8 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: B.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{request.planName}</Text>
                  <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }}>{shortDate(request.createdAt)}</Text>
                </View>
                <View style={{ backgroundColor: status.bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 8 }}>
                  <Tx style={{ color: status.color, fontWeight: '700', fontSize: 11 }}>{status.label}</Tx>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {flatPlans.length > 0 ? (
        <View style={{ marginBottom: 10 }}>
          <SectionHeader title="Plans for many flats" />
          <Tx style={{ color: B.muted, fontSize: 13, lineHeight: 18, marginTop: -6, marginBottom: 12 }}>
            Nothing is paid in the app. Send a request and our team will call you, take the payment and start your plan. You then post flats without paying for each one.
          </Tx>
          {flatPlans.map((plan) => {
            const asked = alreadyAsked(plan.id);
            return (
              <PlanCard
                key={plan.id}
                plan={plan}
                action={(
                  <PrimaryButton
                    label={asked ? 'Request sent' : `Request ${plan.name}`}
                    disabled={asked}
                    style={{ marginTop: 14, backgroundColor: plan.color, opacity: asked ? 0.5 : 1 }}
                    onPress={() => setForm({ plan, name: user?.name || '', phone: user?.phone || '', email: user?.email || '', message: '', flats: '' })}
                  />
                )}
              />
            );
          })}
        </View>
      ) : null}

      {pgPlans.length > 0 ? (
        <View style={{ marginBottom: 10 }}>
          <SectionHeader title="PG and hostel plans" />
          <Tx style={{ color: B.muted, fontSize: 13, lineHeight: 18, marginTop: -6, marginBottom: 12 }}>
            Paid in the app when you post your property. A plan lets you keep your vacant beds up to date.
          </Tx>
          {pgPlans.map((plan) => <PlanCard key={plan.id} plan={plan} action={inAppAction('Post a PG', 'PG/Hostel')} />)}
        </View>
      ) : null}

      {colivingPlans.length > 0 ? (
        <View style={{ marginBottom: 10 }}>
          <SectionHeader title="Coliving plans" />
          <Tx style={{ color: B.muted, fontSize: 13, lineHeight: 18, marginTop: -6, marginBottom: 12 }}>
            Paid in the app when you post your property. A plan lets you keep your vacant beds up to date.
          </Tx>
          {colivingPlans.map((plan) => <PlanCard key={plan.id} plan={plan} action={inAppAction('Post a coliving space', 'PG/Hostel')} />)}
        </View>
      ) : null}

      {pricedTypes.length > 0 ? (
        <View style={{ marginBottom: 10 }}>
          <SectionHeader title="Cost to list one property" />
          {pricedTypes.map((cost: any) => (
            <View key={cost.propertyType} style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 12, marginBottom: 8 }}>
              <Text style={{ color: B.text, fontWeight: '700', fontSize: 14, marginBottom: 4 }}>{cost.propertyType}</Text>
              {cost.bands.filter((b: any) => b.price > 0 || b.minimum > 0).map((band: any) => (
                <View key={band.band} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 }}>
                  <Tx style={{ color: B.muted, fontSize: 13 }}>{band.band === 'sqft' && band.minimum > 0 ? `Per sqft (minimum ${inr(band.minimum)})` : band.label}</Tx>
                  <Text style={{ color: B.text, fontSize: 13, fontWeight: '600' }}>{inr(band.band === 'sqft' ? band.price : band.charges.total)}</Text>
                </View>
              ))}
            </View>
          ))}
          <Tx style={{ color: B.faint, fontSize: 12, lineHeight: 17 }}>
            {`Paid in the app when you post. BHK prices include GST; sqft rates have ${catalog?.gstPercent}% GST added. If admin does not approve a listing, the money is returned.`}
          </Tx>
        </View>
      ) : null}

      <PlanRequestSheet
        visible={!!form}
        title={form ? `Request ${form.plan.name}` : ''}
        note={form ? `${inr(form.plan.charges.total)} including GST. Nothing is paid now: our team will call you to take the payment and start the plan.` : ''}
        values={form || { name: '', phone: '', email: '', message: '' }}
        onChange={(values) => setForm((f) => (f ? { ...f, ...values } : f))}
        onClose={() => setForm(null)}
        onSend={sendRequest}
        sending={sending}
        messagePlaceholder="A good time to call, where your flats are"
      >
        <FieldLabel label="How many flats do you have?" optional />
        <TextInput
          value={form?.flats || ''}
          onChangeText={(flats) => setForm((f) => (f ? { ...f, flats: flats.replace(/[^0-9]/g, '') } : f))}
          placeholder="e.g. 12"
          placeholderTextColor={B.faint}
          keyboardType="number-pad"
          maxLength={5}
          style={ui.input}
        />
      </PlanRequestSheet>
    </View>
  );
}
