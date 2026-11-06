import React, { useCallback, useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { BackButton } from '../components/BackButton';
import { useTranslation } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';
import { useStore } from '../store/useStore';
import { b2bApi, b2bErrorMessage, B2BBusiness, B2BBusinessPlan, B2BPlan, B2BPlanFeatureInfo, B2BPlanRequest, B2BTopPackage, B2BTopPackages } from './b2b/b2bApi';
import { B, Chip, Empty, Loading, PrimaryButton, SectionHeader, Tx, inr, shortDate } from './b2b/b2bUi';
import { durationText, featureLine, packageLength, packageTotal, planDate } from './b2b/b2bPlanText';
import { FieldLabel, PlanRequestSheet, REQUEST_STATUS, isOpenRequest } from './PlanRequestSheet';
import RentalPlansSection from './rentals/RentalPlansSection';

type RequestForm = { plan: B2BPlan; packageName: string; businessId: string; name: string; phone: string; email: string; message: string };

// The B2B packages (set from the packages Excel and changed by admin), for
// reading only: nothing is paid in the app. An owner sends a request; admin
// contacts them, takes the payment and assigns the package. Rental plans have
// their own section (RentalPlansSection).
export const SubscriptionsScreen: React.FC<RootStackScreenProps<'Subscriptions'>> = ({ navigation, route }) => {
  const { isTablet, layout } = useResponsive();
  useTranslation();
  const insets = useSafeAreaInsets();
  const user = useStore((state) => state.user);
  const [businesses, setBusinesses] = useState<B2BBusiness[]>([]);
  const [businessId, setBusinessId] = useState<string | undefined>(route.params?.businessId);
  const [catalog, setCatalog] = useState<{ features: B2BPlanFeatureInfo[]; plans: B2BPlan[] }>({ features: [], plans: [] });
  const [requests, setRequests] = useState<B2BPlanRequest[]>([]);
  const [current, setCurrent] = useState<B2BBusinessPlan | null>(null);
  const [top, setTop] = useState<B2BTopPackages | null>(null);
  const [topDays, setTopDays] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [section, setSection] = useState<'b2b' | 'rentals'>(route.params?.section || 'b2b');
  const [rentalsRefresh, setRentalsRefresh] = useState(0);
  const [form, setForm] = useState<RequestForm | null>(null);
  const [sending, setSending] = useState(false);
  // Only the latest answer counts when the owner switches business quickly.
  const packageRequest = useRef(0);

  const loadPackage = useCallback(async (id: string | undefined) => {
    const request = ++packageRequest.current;
    const [plan, positions] = await Promise.all([id ? b2bApi.businessPlan(id) : null, b2bApi.topPackages(id)]);
    if (request !== packageRequest.current) return;
    setCurrent(plan);
    setTop(positions);
  }, []);

  const load = useCallback(async () => {
    try {
      const [offered, mine, sent] = await Promise.all([
        b2bApi.plans(),
        b2bApi.myBusinesses().catch(() => [] as B2BBusiness[]),
        b2bApi.myPlanRequests().catch(() => [] as B2BPlanRequest[]),
      ]);
      setCatalog(offered);
      setBusinesses(mine);
      setRequests(sent);
      setBusinessId((id) => (id && mine.some((b) => b.id === id) ? id : mine[0]?.id));
    } catch (error) {
      console.warn('Failed to load B2B packages:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useFocusEffect(useCallback(() => {
    loadPackage(businessId).catch((error) => console.warn('Failed to load the business package:', error));
  }, [businessId, loadPackage]));

  const business = businesses.find((b) => b.id === businessId);
  const paidPlans = catalog.plans.filter((p) => !p.isFree);
  // Admin can tick Listing on the No package row to bring free listing back.
  const mustBuy = paidPlans.length > 0 && !catalog.plans.find((p) => p.isFree)?.features.listing?.enabled;
  const subscription = current?.subscription || null;
  const onPaidPlan = !!subscription && !!current?.plan && !current.plan.isFree;
  const queued = (current?.history || []).filter((s) => s.status === 'Scheduled');
  const runningTop = current?.top || null;
  const hidden = current?.listed === false && !!business?.isVerified;
  const topLengths = top?.durations || [];
  const shownLength = topLengths.find((d) => d.days === topDays) || topLengths[0];

  const alreadyAsked = (planId: string) => requests.some((r) => r.planId === planId && r.b2bBusinessId === businessId && isOpenRequest(r));

  const openForm = (plan: B2BPlan, packageName: string) => {
    if (!businessId) {
      Alert.alert('List your business first', 'A package is for one of your listed businesses.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'List your business', onPress: () => navigation.navigate('EditB2BBusiness') },
      ]);
      return;
    }
    setForm({ plan, packageName, businessId, name: user?.name || '', phone: user?.phone || '', email: user?.email || '', message: '' });
  };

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
      await b2bApi.requestPlan({
        businessId: form.businessId,
        planId: form.plan.id,
        contactName: form.name.trim(),
        contactPhone: form.phone.trim(),
        contactEmail: form.email.trim(),
        message: form.message.trim(),
      });
      const sentFor = form;
      setForm(null);
      Alert.alert('Request sent', `Our team will call you on ${sentFor.phone.trim()} about ${sentFor.packageName}.`);
      load();
    } catch (error) {
      Alert.alert('Could not send your request', b2bErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const positionRow = (position: B2BTopPackage) => {
    const taken = position.status === 'taken';
    const yours = position.status === 'yours';
    const asked = alreadyAsked(position.id);
    const category = top?.category;
    const packageName = category ? `${position.name} in ${category}, ${durationText(position.durationDays)}` : `${position.name}, ${durationText(position.durationDays)}`;
    return (
      <View key={position.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, borderWidth: yours ? 2 : 1, borderColor: yours ? B.primary : B.border, padding: 12, marginTop: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: taken ? B.faint : B.text, fontWeight: '800', fontSize: 15 }}>{position.name}</Text>
          <Text style={{ color: taken ? B.faint : B.text, fontSize: 13.5, marginTop: 1 }}>
            {inr(packageTotal(position))}
            {position.charges ? <Text style={{ color: B.muted, fontSize: 12 }}> incl. GST</Text> : null}
          </Text>
          {taken && position.until ? <Tx style={{ color: B.muted, fontSize: 12, marginTop: 1 }}>{`Taken until ${planDate(position.until)}`}</Tx> : null}
          {yours ? <Tx style={{ color: B.primary, fontSize: 12, fontWeight: '600', marginTop: 1 }}>{`Yours until ${planDate(position.until)}`}</Tx> : null}
        </View>
        {taken ? (
          <Tx style={{ color: B.faint, fontWeight: '700', fontSize: 12.5 }}>Taken</Tx>
        ) : asked ? (
          <Tx style={{ color: B.muted, fontWeight: '700', fontSize: 12.5 }}>Request sent</Tx>
        ) : (
          <TouchableOpacity
            onPress={() => openForm(position, packageName)}
            activeOpacity={0.85}
            style={{ backgroundColor: yours ? B.primarySoft : B.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, marginLeft: 10 }}
          >
            <Tx style={{ color: yours ? B.primary : '#fff', fontWeight: '700', fontSize: 13 }}>{yours ? 'Renew' : 'Request'}</Tx>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100 flex-row items-center justify-between" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <BackButton onPress={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('Main', { screen: 'ProfileTab' });
            }
          }} style={{ marginRight: 16 }} />
        <Text className="text-slate-800 font-extrabold text-lg flex-1">Subscriptions</Text>
        <View className="w-10" />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={[{ flex: 1, backgroundColor: B.bg }, isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : null]}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setRentalsRefresh((n) => n + 1); load(); loadPackage(businessId).catch(() => undefined); }} tintColor={B.primary} />}
      >
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <Chip label="B2B" active={section === 'b2b'} onPress={() => setSection('b2b')} />
          <Chip label="Rentals" active={section === 'rentals'} onPress={() => setSection('rentals')} />
        </View>

        {section === 'rentals' ? (
          <RentalPlansSection navigation={navigation} refreshKey={rentalsRefresh} />
        ) : loading ? (
          <Loading />
        ) : (
          <>
            {businesses.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ gap: 8 }}>
                {businesses.map((b) => (
                  <Chip key={b.id} label={b.name} active={b.id === businessId} onPress={() => setBusinessId(b.id)} />
                ))}
              </ScrollView>
            ) : null}

            {business ? (
              <View style={{ backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: B.border, padding: 16 }}>
                <Tx style={{ color: B.muted, fontSize: 12, fontWeight: '600' }}>{`Current package of ${business.name}`}</Tx>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: current?.plan?.color || B.faint, marginRight: 8 }} />
                  <Text style={{ color: B.text, fontWeight: '800', fontSize: 18 }}>{current?.plan?.name || 'No package'}</Text>
                </View>
                {onPaidPlan ? <Text style={{ color: B.muted, fontSize: 13, marginTop: 4 }}>{`Until ${planDate(subscription!.endsAt)}`}</Text> : null}
                {queued.map((s) => (
                  <Text key={s.id} style={{ color: B.muted, fontSize: 13, marginTop: 2 }}>
                    {`Then ${s.plan?.name || 'renewal'} until ${planDate(s.endsAt)}`}
                  </Text>
                ))}
                {runningTop ? (
                  <Text style={{ color: B.text, fontSize: 13, fontWeight: '600', marginTop: 4 }}>
                    {`${runningTop.name} in ${runningTop.categoryName}, until ${planDate(runningTop.endsAt)}`}
                  </Text>
                ) : null}
                {!business.isVerified ? (
                  <Tx style={{ color: B.amber, fontSize: 12.5, marginTop: 8 }}>This listing is waiting for approval.</Tx>
                ) : null}
                {current?.freeListing && current.listed && !onPaidPlan && !runningTop ? (
                  <Tx style={{ color: B.muted, fontSize: 12.5, marginTop: 8, lineHeight: 18 }}>Buyers can see this business for free. A package puts it higher in results and shows who viewed it.</Tx>
                ) : null}
                {hidden ? (
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', backgroundColor: B.amberSoft, borderRadius: 10, padding: 10, marginTop: 10 }}>
                    <LucideIcon name="EyeOff" size={15} color={B.amber} style={{ marginTop: 1 }} />
                    <Tx style={{ color: B.text, fontSize: 12.5, marginLeft: 8, flex: 1, lineHeight: 18 }}>
                      {`Buyers cannot see ${business.name} until it has a package.`}
                    </Tx>
                  </View>
                ) : null}
              </View>
            ) : null}

            {requests.length > 0 ? (
              <View style={{ marginTop: business ? 18 : 0 }}>
                <SectionHeader title="Your requests" />
                {requests.slice(0, 5).map((request) => {
                  const status = REQUEST_STATUS[request.status] || REQUEST_STATUS.New;
                  return (
                    <View key={request.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 12, marginBottom: 8 }}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ color: B.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{request.planName}</Text>
                        <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }} numberOfLines={1}>{`${request.business?.name || ''} · ${shortDate(request.createdAt)}`}</Text>
                      </View>
                      <View style={{ backgroundColor: status.bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 8 }}>
                        <Tx style={{ color: status.color, fontWeight: '700', fontSize: 11 }}>{status.label}</Tx>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {paidPlans.length === 0 ? (
              <Empty icon="Gem" title="Packages are coming soon" subtitle="You will be able to see who viewed and searched for your business." />
            ) : (
              paidPlans.map((plan) => {
                const isCurrent = onPaidPlan && current?.plan?.id === plan.id;
                const asked = alreadyAsked(plan.id);
                return (
                  <View key={plan.id} style={{ backgroundColor: '#fff', borderRadius: 16, borderWidth: isCurrent ? 2 : 1, borderColor: isCurrent ? plan.color : B.border, marginTop: 14, overflow: 'hidden' }}>
                    <View style={{ height: 6, backgroundColor: plan.color }} />
                    <View style={{ padding: 16 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text style={{ color: B.text, fontWeight: '800', fontSize: 18, flex: 1 }}>{plan.name}</Text>
                        {isCurrent ? (
                          <View style={{ backgroundColor: plan.color, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                            <Tx style={{ color: '#fff', fontWeight: '700', fontSize: 11 }}>Current</Tx>
                          </View>
                        ) : null}
                      </View>
                      {plan.targetCustomer ? <Tx style={{ color: B.primary, fontSize: 12.5, fontWeight: '600', marginTop: 2 }}>{`For ${plan.targetCustomer}`}</Tx> : null}
                      {plan.description ? <Tx style={{ color: B.muted, fontSize: 13, marginTop: 2 }}>{plan.description}</Tx> : null}
                      <Text style={{ marginTop: 10 }}>
                        <Text style={{ color: B.text, fontWeight: '800', fontSize: 24 }}>{inr(packageTotal(plan))}</Text>
                        <Text style={{ color: B.muted, fontSize: 13 }}>{` / ${packageLength(plan)}`}</Text>
                      </Text>
                      {plan.charges ? (
                        <Tx style={{ color: B.muted, fontSize: 12, marginTop: 3, lineHeight: 17 }}>
                          {`${inr(plan.charges.listingPrice)} + ${inr(plan.charges.platformFee)} platform fee + ${inr(plan.charges.gstAmount)} GST (${plan.gstPercent}%)`}
                        </Tx>
                      ) : null}
                      <View style={{ marginTop: 12 }}>
                        {catalog.features.map((info) => {
                          const value = plan.features[info.key];
                          return (
                            <View key={info.key} style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 8 }}>
                              <LucideIcon name={value?.enabled ? 'CheckCircle2' : 'XCircle'} size={16} color={value?.enabled ? B.green : '#CBD5E1'} style={{ marginTop: 1 }} />
                              <Tx style={{ color: value?.enabled ? B.text : B.faint, fontSize: 13.5, marginLeft: 8, flex: 1, lineHeight: 19 }}>{featureLine(info, value)}</Tx>
                            </View>
                          );
                        })}
                      </View>
                      <PrimaryButton
                        label={asked ? 'Request sent' : isCurrent ? 'Request a renewal' : `Request ${plan.name}`}
                        onPress={() => openForm(plan, `${plan.name} plan`)}
                        disabled={asked}
                        style={{ marginTop: 16, backgroundColor: plan.color, opacity: asked ? 0.5 : 1 }}
                      />
                    </View>
                  </View>
                );
              })
            )}

            {shownLength ? (
              <View style={{ marginTop: 24 }}>
                <SectionHeader title={top?.category ? `Top positions in ${top.category}` : 'Top positions'} />
                <Tx style={{ color: B.muted, fontSize: 13, lineHeight: 18, marginTop: -6 }}>
                  A fixed place at the top of a category's results, with what every plan includes. One business per position.
                </Tx>
                {topLengths.length > 1 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }} contentContainerStyle={{ gap: 8 }}>
                    {topLengths.map((d) => (
                      <Chip key={d.days} label={durationText(d.days)} active={d.days === shownLength.days} onPress={() => setTopDays(d.days)} />
                    ))}
                  </ScrollView>
                ) : null}
                {shownLength.packages.map(positionRow)}
              </View>
            ) : null}

            <Tx style={{ color: B.faint, fontSize: 12, marginTop: 16, lineHeight: 17 }}>
              {`${mustBuy && !current?.listed ? 'Without a package, buyers cannot see a business. ' : ''}Nothing is paid in the app. Send a request and our team will call you, take the payment and start your package.`}
            </Tx>
          </>
        )}
      </ScrollView>

      <PlanRequestSheet
        visible={!!form}
        title={form ? `Request ${form.packageName}` : ''}
        note={form ? `${inr(packageTotal(form.plan))} including GST. Nothing is paid now: our team will call you to take the payment and start the package.` : ''}
        values={form || { name: '', phone: '', email: '', message: '' }}
        onChange={(values) => setForm((f) => (f ? { ...f, ...values } : f))}
        onClose={() => setForm(null)}
        onSend={sendRequest}
        sending={sending}
        messagePlaceholder="A good time to call, questions about the package"
      >
        {businesses.length > 1 ? (
          <>
            <FieldLabel label="Business" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
              {businesses.map((b) => (
                <Chip key={b.id} label={b.name} active={b.id === form?.businessId} onPress={() => setForm((f) => (f ? { ...f, businessId: b.id } : f))} />
              ))}
            </ScrollView>
          </>
        ) : null}
      </PlanRequestSheet>
    </SafeAreaView>
  );
};

export default SubscriptionsScreen;
