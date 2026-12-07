import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LucideIcon } from '../../components/LucideIcon';
import { useBottomTabBarClearance } from '../../lib/tabBarShared';
import { b2bApi, B2BQuote } from './b2bApi';
import { B, B2BHeader, SectionHeader, Loading, Empty, PrimaryButton } from './b2bUi';
import { B2BEnquiryRow } from './B2BEnquiryRow';

type Summary = Awaited<ReturnType<typeof b2bApi.mySummary>>;

// The buyer's side of B2B: what they have asked for and what came back.
// (The seller's side is the Business Dashboard, under the Profile tab.)
export default function MyB2BScreen({ navigation }: any) {
  const tabBarClearance = useBottomTabBarClearance();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setSummary(await b2bApi.mySummary());
    } catch (error) {
      console.warn('Failed to load My B2B:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // The three counters are one list of requests seen at different stages:
  // waiting for a quote, quote received, and confirmed.
  const stats = [
    { label: 'My Enquiries', value: summary?.enquiries ?? 0, icon: 'ClipboardList', bg: '#DBEAFE', fg: '#1D4ED8', status: 'Pending', title: 'My Enquiries' },
    { label: 'My Quotes', value: summary?.quotes ?? 0, icon: 'FileText', bg: '#EDE9FE', fg: '#7C3AED', status: 'Quote Received', title: 'My Quotes' },
    { label: 'My Orders', value: summary?.orders ?? 0, icon: 'ShoppingBag', bg: '#DCFCE7', fg: '#16A34A', status: 'Confirmed', title: 'My Orders' },
  ];

  const tiles = [
    { label: 'Saved Businesses', icon: 'Heart', fg: '#E11D48', bg: '#FFE4E6', onPress: () => navigation.navigate('B2BCollection', { mode: 'saved' }) },
    { label: 'My Reviews', icon: 'Star', fg: '#D97706', bg: '#FEF3C7', onPress: () => navigation.navigate('B2BCollection', { mode: 'myReviews' }) },
    { label: 'Recent Businesses', icon: 'History', fg: '#1D4ED8', bg: '#DBEAFE', onPress: () => navigation.navigate('B2BCollection', { mode: 'recent' }) },
  ];

  const openQuote = (quote: B2BQuote) => navigation.navigate('B2BEnquiryDetail', { quote, mode: 'buyer' });

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title="My B2B" onBack={() => navigation.navigate('B2BMain')} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: tabBarClearance }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={B.primary} />}
      >
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {stats.map((stat) => (
            <TouchableOpacity
              key={stat.label}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('B2BEnquiries', { mode: 'buyer', status: stat.status, title: stat.title })}
              style={{ flex: 1, backgroundColor: stat.bg, borderRadius: 14, padding: 12 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <LucideIcon name={stat.icon} size={15} color={stat.fg} />
                <Text style={{ color: B.text, fontWeight: '600', fontSize: 11.5, marginLeft: 5, flexShrink: 1 }} numberOfLines={1}>{stat.label}</Text>
              </View>
              <Text style={{ color: B.text, fontWeight: '800', fontSize: 24, marginTop: 8 }}>{stat.value}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          {tiles.map((tile) => (
            <TouchableOpacity key={tile.label} activeOpacity={0.85} onPress={tile.onPress} style={{ flex: 1, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: B.border, padding: 12 }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: tile.bg, alignItems: 'center', justifyContent: 'center' }}>
                <LucideIcon name={tile.icon} size={17} color={tile.fg} fill={tile.icon === 'Heart' ? tile.fg : 'none'} />
              </View>
              <Text style={{ color: B.text, fontWeight: '700', fontSize: 12.5, marginTop: 10 }} numberOfLines={2}>{tile.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ marginTop: 22 }}>
          <SectionHeader
            title="Recent Enquiries"
            actionLabel={summary && summary.recentEnquiries.length > 0 ? 'View All' : undefined}
            onAction={() => navigation.navigate('B2BEnquiries', { mode: 'buyer', title: 'My Enquiries' })}
          />
          {loading ? (
            <Loading />
          ) : !summary || summary.recentEnquiries.length === 0 ? (
            <Empty
              icon="ClipboardList"
              title="No enquiries yet"
              subtitle="Request a quote from a business and it will show up here."
              action={<PrimaryButton label="Find businesses" onPress={() => navigation.navigate('B2BBusinessList', { title: 'Businesses Near You' })} />}
            />
          ) : (
            summary.recentEnquiries.map((quote) => (
              <B2BEnquiryRow key={quote.id} quote={quote} mode="buyer" onPress={() => openQuote(quote)} />
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}
