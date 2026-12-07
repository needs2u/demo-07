import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { b2bApi, B2BBusiness, B2BReview, b2bErrorMessage } from './b2bApi';
import { B, B2BHeader, BusinessCard, Loading, Empty, shortDate, ui } from './b2bUi';
import { loadRecentBusinesses } from './b2bRecent';
import { useSaveToggle } from './useSaveToggle';

type Mode = 'saved' | 'recent' | 'myReviews' | 'receivedReviews';

const TITLES: Record<Mode, string> = {
  saved: 'Saved Businesses',
  recent: 'Recent Businesses',
  myReviews: 'My Reviews',
  receivedReviews: 'Reviews',
};

// The simple lists reached from My B2B and the Business Dashboard:
// businesses I saved, businesses I viewed recently, reviews I wrote, and
// (for an owner) reviews my businesses received.
export default function B2BCollectionScreen({ navigation, route }: any) {
  const mode: Mode = route.params?.mode || 'saved';
  const insets = useSafeAreaInsets();
  const [businesses, setBusinesses] = useState<B2BBusiness[]>([]);
  const [reviews, setReviews] = useState<B2BReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const toggleSave = useSaveToggle(setBusinesses);

  const isReviews = mode === 'myReviews' || mode === 'receivedReviews';

  const load = useCallback(async () => {
    try {
      if (mode === 'saved') setBusinesses(await b2bApi.saved());
      else if (mode === 'recent') setBusinesses((await loadRecentBusinesses()) as B2BBusiness[]);
      else if (mode === 'myReviews') setReviews(await b2bApi.myReviews());
      else setReviews(await b2bApi.receivedReviews());
    } catch (error) {
      console.warn('Failed to load B2B list:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mode]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const removeReview = (review: B2BReview) => {
    Alert.alert('Delete this review?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await b2bApi.deleteReview(review.id);
            setReviews((rows) => rows.filter((r) => r.id !== review.id));
          } catch (error) {
            Alert.alert('Could not delete', b2bErrorMessage(error));
          }
        },
      },
    ]);
  };

  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={B.primary} />;
  const contentStyle = { padding: 16, paddingBottom: insets.bottom + 24 };

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title={TITLES[mode]} onBack={() => navigation.goBack()} />
      {loading ? (
        <Loading />
      ) : isReviews ? (
        <FlatList
          data={reviews}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={contentStyle}
          refreshControl={refreshControl}
          ListEmptyComponent={
            <Empty icon="Star" title="No reviews yet" subtitle={mode === 'myReviews' ? 'Reviews you write for businesses will appear here.' : 'Reviews from buyers will appear here.'} />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => item.b2bBusinessId && navigation.navigate('B2BProfile', { id: item.b2bBusinessId })}
              style={[ui.card, { padding: 12 }]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ flex: 1, color: B.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>
                  {mode === 'myReviews' ? item.business?.name || 'Business' : item.user?.name || 'Buyer'}
                </Text>
                <Text style={{ color: B.faint, fontSize: 11.5 }}>{shortDate(item.updatedAt || item.createdAt)}</Text>
              </View>
              {mode === 'receivedReviews' && item.business?.name ? (
                <Text style={{ color: B.muted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>For {item.business.name}</Text>
              ) : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 5 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <LucideIcon key={star} name="Star" size={13} color={B.amber} fill={star <= item.rating ? B.amber : 'none'} />
                ))}
                <View style={{ flex: 1 }} />
                {mode === 'myReviews' ? (
                  <TouchableOpacity onPress={() => removeReview(item)} hitSlop={10}>
                    <LucideIcon name="Trash2" size={15} color={B.red} />
                  </TouchableOpacity>
                ) : null}
              </View>
              {item.comment ? <Text style={{ color: B.muted, fontSize: 13, lineHeight: 19, marginTop: 6 }}>{item.comment}</Text> : null}
            </TouchableOpacity>
          )}
        />
      ) : (
        <FlatList
          data={businesses}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={contentStyle}
          refreshControl={refreshControl}
          ListEmptyComponent={
            mode === 'saved' ? (
              <Empty icon="Heart" title="No saved businesses" subtitle="Tap the heart on a business to keep it here." />
            ) : (
              <Empty icon="History" title="No recent businesses" subtitle="Businesses you view will appear here." />
            )
          }
          renderItem={({ item }) => (
            <BusinessCard
              business={item}
              onPress={() => navigation.navigate('B2BProfile', { id: item.id })}
              // Recent entries are a local snapshot with no saved state, so
              // they show no heart; a saved one un-saves and leaves the list.
              onToggleSave={mode === 'saved' ? async () => {
                if (await toggleSave(item)) setBusinesses((rows) => rows.filter((r) => r.id !== item.id));
              } : undefined}
            />
          )}
        />
      )}
    </View>
  );
}
