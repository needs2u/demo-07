import React, { useCallback, useState } from 'react';
import { View, FlatList, ScrollView, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { b2bApi, B2BQuote } from './b2bApi';
import { B, B2BHeader, Chip, Loading, Empty } from './b2bUi';
import { B2BEnquiryRow } from './B2BEnquiryRow';

// "Replied" is how the previous app version stored an answered request, so
// it counts as a received quote.
const FILTERS: { key: string; label: string; statuses: string[] }[] = [
  { key: '', label: 'All', statuses: [] },
  { key: 'Pending', label: 'Pending', statuses: ['Pending'] },
  { key: 'Quote Received', label: 'Quote Received', statuses: ['Quote Received', 'Replied'] },
  { key: 'Confirmed', label: 'Confirmed', statuses: ['Confirmed'] },
  { key: 'Rejected', label: 'Declined', statuses: ['Rejected'] },
];

// Quote requests, for either side:
//   mode 'buyer' — the requests I sent (My Enquiries / My Quotes / My Orders)
//   mode 'owner' — the requests my businesses received
export default function B2BEnquiriesScreen({ navigation, route }: any) {
  const mode: 'buyer' | 'owner' = route.params?.mode === 'owner' ? 'owner' : 'buyer';
  const insets = useSafeAreaInsets();
  const [quotes, setQuotes] = useState<B2BQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string>(route.params?.status || '');
  // "View Leads" on one listing shows that listing's requests only.
  const onlyBusinessId: string | undefined = route.params?.businessId;

  const load = useCallback(async () => {
    try {
      const rows = mode === 'owner' ? await b2bApi.incomingQuotes() : await b2bApi.myEnquiries();
      setQuotes(onlyBusinessId ? rows.filter((row) => row.b2bBusinessId === onlyBusinessId) : rows);
    } catch (error) {
      console.warn('Failed to load B2B enquiries:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mode, onlyBusinessId]);

  // Reloaded on return from a request's detail, where its status may have
  // just changed.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const statuses = FILTERS.find((f) => f.key === filter)?.statuses || [];
  const visible = statuses.length ? quotes.filter((q) => statuses.includes(q.status)) : quotes;
  const title = route.params?.title || (mode === 'owner' ? 'Enquiries' : 'My Enquiries');

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title={title} onBack={() => navigation.goBack()} />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12 }}>
          {FILTERS.map((entry) => (
            <Chip key={entry.key || 'all'} label={entry.label} active={filter === entry.key} onPress={() => setFilter(entry.key)} />
          ))}
        </ScrollView>
      </View>
      {loading ? (
        <Loading />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={B.primary} />}
          ListEmptyComponent={
            <Empty
              icon="ClipboardList"
              title="Nothing here yet"
              subtitle={mode === 'owner' ? 'Requests from buyers will appear here.' : 'Requests you send to businesses will appear here.'}
            />
          }
          renderItem={({ item }) => (
            <B2BEnquiryRow quote={item} mode={mode} onPress={() => navigation.navigate('B2BEnquiryDetail', { quote: item, mode })} />
          )}
        />
      )}
    </View>
  );
}
