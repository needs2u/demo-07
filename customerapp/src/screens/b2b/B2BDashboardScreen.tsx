import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect } from '@react-navigation/native';
import { LucideIcon } from '../../components/LucideIcon';
import { resolveThumbnailUrl } from '../../api/client';
import { useBottomTabBarClearance } from '../../lib/tabBarShared';
import { b2bApi } from './b2bApi';
import { B, B2BHeader, SectionHeader, Loading, Empty, PrimaryButton, ui } from './b2bUi';
import { B2BSelect } from './B2BSelect';
import { B2BEnquiryRow } from './B2BEnquiryRow';

type Summary = Awaited<ReturnType<typeof b2bApi.ownerSummary>>;

const RANGES: { label: string; days: number }[] = [
  { label: 'Last 7 Days', days: 7 },
  { label: 'Last 30 Days', days: 30 },
  { label: 'Last 90 Days', days: 90 },
  { label: 'Last 12 Months', days: 365 },
];

// The business owner's home — the "Profile" tab of the B2B bottom bar.
export default function B2BDashboardScreen({ navigation }: any) {
  const tabBarClearance = useBottomTabBarClearance();
  const [days, setDays] = useState(30);
  const [summary, setSummary] = useState<Summary | null>(null);
  // The package of the business shown at the top (null on an older server).
  const [plan, setPlan] = useState<{ name: string; color: string; hasPackage: boolean; hidden: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await b2bApi.ownerSummary(days);
      setSummary(next);
      const firstId = next.businesses[0]?.id;
      const current = firstId ? await b2bApi.businessPlan(firstId).catch(() => null) : null;
      if (current?.plan) {
        const onPlan = !current.plan.isFree;
        setPlan({
          name: onPlan ? `${current.plan.name} plan` : current.top ? `${current.top.name} in ${current.top.categoryName}` : current.plan.name,
          color: current.plan.color,
          hasPackage: onPlan || !!current.top,
          // A listing waiting for approval is hidden too, but no package fixes that.
          hidden: current.listed === false && !!current.business.isVerified,
        });
      } else {
        setPlan(null);
      }
    } catch (error) {
      console.warn('Failed to load B2B dashboard:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [days]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const businesses = summary?.businesses || [];
  const first = businesses[0];
  const logo = first?.logo ? resolveThumbnailUrl(first.logo, 120) : null;

  const stats = summary ? [
    { label: 'Enquiries', value: String(summary.enquiries), icon: 'ClipboardList', bg: '#DBEAFE', fg: '#1D4ED8', onPress: () => navigation.navigate('B2BEnquiries', { mode: 'owner', title: 'Enquiries' }) },
    { label: 'New Quotes', value: String(summary.newQuotes), icon: 'FileText', bg: '#DCFCE7', fg: '#16A34A', onPress: () => navigation.navigate('B2BEnquiries', { mode: 'owner', status: 'Pending', title: 'Awaiting Your Quote' }) },
    { label: 'Orders', value: String(summary.orders), icon: 'ShoppingBag', bg: '#EDE9FE', fg: '#7C3AED', onPress: () => navigation.navigate('B2BEnquiries', { mode: 'owner', status: 'Confirmed', title: 'Orders' }) },
    { label: 'Products', value: String(summary.products), icon: 'Package', bg: '#FFEDD5', fg: '#EA580C', onPress: () => navigation.navigate('B2BManageItems') },
    { label: 'Reviews', value: summary.rating > 0 ? summary.rating.toFixed(1) : '—', icon: 'Star', bg: '#FEF3C7', fg: '#D97706', onPress: () => navigation.navigate('B2BCollection', { mode: 'receivedReviews' }) },
    { label: 'Profile Views', value: String(summary.leads), icon: 'Eye', bg: '#DBEAFE', fg: '#1D4ED8', onPress: () => navigation.navigate('B2BInsights', { businessId: first?.id }) },
  ] : [];

  const actions = [
    { label: 'Add Product/\nService', icon: 'Plus', onPress: () => navigation.navigate('B2BItemForm') },
    { label: 'Manage Products', icon: 'Package', onPress: () => navigation.navigate('B2BManageItems') },
    { label: 'View Enquiries', icon: 'ClipboardList', onPress: () => navigation.navigate('B2BEnquiries', { mode: 'owner', title: 'Enquiries' }) },
    { label: 'Manage Orders', icon: 'ShoppingBag', onPress: () => navigation.navigate('B2BEnquiries', { mode: 'owner', status: 'Confirmed', title: 'Orders' }) },
    { label: 'Update Profile', icon: 'Pencil', onPress: () => navigation.navigate('MyB2BBusinesses') },
    { label: 'View Reviews', icon: 'Star', onPress: () => navigation.navigate('B2BCollection', { mode: 'receivedReviews' }) },
    { label: 'Chats', icon: 'MessageSquare', onPress: () => navigation.navigate('MyB2BChats') },
    { label: 'Add Business', icon: 'Store', onPress: () => navigation.navigate('EditB2BBusiness') },
    { label: 'Business Insights', icon: 'Activity', onPress: () => navigation.navigate('B2BInsights', { businessId: first?.id }) },
    { label: 'Packages', icon: 'Gem', onPress: () => navigation.navigate('Subscriptions', { businessId: first?.id }) },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title="Business Dashboard" onBack={() => navigation.navigate('B2BMain')} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: tabBarClearance }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={B.primary} />}
      >
        {loading ? (
          <Loading />
        ) : businesses.length === 0 ? (
          <Empty
            icon="Store"
            title="You have not listed a business yet"
            subtitle="List your business to receive quote requests from buyers."
            action={<PrimaryButton label="List your business" onPress={() => navigation.navigate('EditB2BBusiness')} />}
          />
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
              <TouchableOpacity activeOpacity={0.85} onPress={() => navigation.navigate('MyB2BBusinesses')} style={{ flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0 }}>
                <View style={ui.logo}>
                  {logo ? (
                    <Image source={{ uri: logo }} style={{ width: 46, height: 46, borderRadius: 10 }} contentFit="cover" />
                  ) : (
                    <LucideIcon name="Building2" size={22} color={B.primary} />
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
                  <Text style={{ color: B.text, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{first?.name}</Text>
                  <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }} numberOfLines={1}>
                    {businesses.length > 1 ? `and ${businesses.length - 1} more ${businesses.length === 2 ? 'business' : 'businesses'}` : first?.businessType || (first?.isVerified ? 'Verified listing' : 'Pending review')}
                  </Text>
                </View>
              </TouchableOpacity>
              <B2BSelect
                value={RANGES.find((r) => r.days === days)?.label || ''}
                options={RANGES.map((r) => r.label)}
                title="Show activity for"
                style={{ width: 140, height: 38, marginLeft: 8 }}
                onChange={(label) => setDays(RANGES.find((r) => r.label === label)?.days || 30)}
              />
            </View>

            {plan ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => navigation.navigate(plan.hidden ? 'Subscriptions' : 'B2BInsights', { businessId: first?.id })}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: plan.hidden ? B.amber : B.border, padding: 12, marginBottom: 12 }}
              >
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: B.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <LucideIcon name={plan.hidden ? 'EyeOff' : 'Gem'} size={18} color={plan.hidden ? B.amber : plan.color} />
                </View>
                <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
                  <Text style={{ color: B.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>{plan.hidden ? 'Hidden from buyers' : plan.name}</Text>
                  <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }} numberOfLines={1}>{plan.hidden ? 'Request a package so buyers can find you' : 'See who viewed and searched for your business'}</Text>
                </View>
                <TouchableOpacity onPress={() => navigation.navigate('Subscriptions', { businessId: first?.id })} hitSlop={8} style={{ backgroundColor: plan.hasPackage ? B.primarySoft : B.primary, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginLeft: 8 }}>
                  <Text style={{ color: plan.hasPackage ? B.primary : '#fff', fontWeight: '700', fontSize: 12 }}>{plan.hasPackage ? 'Packages' : plan.hidden ? 'Choose' : 'Upgrade'}</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            ) : null}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 }}>
              {stats.map((stat) => (
                <View key={stat.label} style={{ width: '33.333%', padding: 5 }}>
                  <TouchableOpacity disabled={!stat.onPress} activeOpacity={0.85} onPress={stat.onPress} style={{ backgroundColor: stat.bg, borderRadius: 14, padding: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <LucideIcon name={stat.icon} size={14} color={stat.fg} />
                      <Text style={{ color: B.text, fontWeight: '600', fontSize: 11.5, marginLeft: 5, flexShrink: 1 }} numberOfLines={1}>{stat.label}</Text>
                    </View>
                    <Text style={{ color: B.text, fontWeight: '800', fontSize: 22, marginTop: 8 }}>{stat.value}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
            {/* Products, Reviews and Leads are running totals; the other
                three count the selected period. */}
            <Text style={{ color: B.faint, fontSize: 11.5, marginTop: 6 }}>
              Enquiries, new quotes and orders are for the selected period. Leads are profile views.
            </Text>

            <View style={{ marginTop: 20 }}>
              <SectionHeader title="Quick Actions" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 }}>
                {actions.map((action) => (
                  <View key={action.label} style={{ width: '33.333%', padding: 5 }}>
                    <TouchableOpacity activeOpacity={0.85} onPress={action.onPress} style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: B.border, paddingVertical: 14, alignItems: 'center', minHeight: 86, justifyContent: 'center' }}>
                      <LucideIcon name={action.icon} size={20} color={B.primary} />
                      <Text style={{ color: B.text, fontWeight: '600', fontSize: 11.5, textAlign: 'center', marginTop: 7, paddingHorizontal: 4 }}>{action.label}</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>

            <View style={{ marginTop: 20 }}>
              <SectionHeader
                title="Recent Enquiries"
                actionLabel={summary && summary.recentEnquiries.length > 0 ? 'View All' : undefined}
                onAction={() => navigation.navigate('B2BEnquiries', { mode: 'owner', title: 'Enquiries' })}
              />
              {!summary || summary.recentEnquiries.length === 0 ? (
                <Empty icon="ClipboardList" title="No enquiries yet" subtitle="Quote requests from buyers will appear here." />
              ) : (
                summary.recentEnquiries.map((quote) => (
                  <B2BEnquiryRow key={quote.id} quote={quote} mode="owner" onPress={() => navigation.navigate('B2BEnquiryDetail', { quote, mode: 'owner' })} />
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
