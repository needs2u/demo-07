import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import apiClient from '../../api/client';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { getPropertyImage } from './utils/imageUtils';
import { useTranslation } from '../../constants/translations';
import { BackButton } from '../../components/BackButton';

export default function RentalsChatsScreen({ navigation, route }) {
  const { user, properties, bookings, loadBookings } = useStore(
    useShallow((state) => ({
      user: state.user,
      properties: state.properties,
      bookings: state.bookings,
      loadBookings: state.loadBookings,
    }))
  );
  const { t } = useTranslation();
  const propertyId = route?.params?.propertyId;
  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchChats = useCallback(async () => {
    const userId = user?.id || user?._id;
    if (!userId) { setLoading(false); return; }
    try {
      const response = await apiClient.get(`/chat/property/user/${userId}`);
      if (Array.isArray(response.data)) setChats(response.data);
    } catch (error) {
      console.warn('[Chats] Fetch failed:', error?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    fetchChats();
    // Visit requests below need the full bookings list — load it in case this
    // screen was opened directly (e.g. from My Properties) without visiting
    // the main Bookings tab first.
    loadBookings();
  }, [fetchChats]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchChats(), loadBookings()]);
  }, [fetchChats]);

  const myId = user?.id || user?._id;
  const filteredChats = propertyId
    ? chats.filter((c) => (c.property?.id || c.property?._id) === propertyId)
    : chats;

  // Only scoped-to-one-property (opened from "Property Leads & Inquiries" on
  // My Properties) shows visit requests — the generic all-chats inbox stays
  // as-is otherwise.
  const visitRequests = propertyId
    ? bookings.filter((b) => {
        const bPropertyId = b.propertyId?.id || b.propertyId?._id;
        const bOwnerId = b.propertyOwnerId?.id || b.propertyOwnerId?._id;
        return bPropertyId === propertyId && bOwnerId === myId;
      })
    : [];

  const scopedProperty = propertyId
    ? properties.find((p) => (p.id || p._id) === propertyId)
    : null;

  const renderChatItem = ({ item }) => {
    const isOwner = item.ownerId === myId;
    const otherUser = isOwner ? item.enquirer : item.owner;
    const lastMessage = item.messages?.[item.messages.length - 1] || item.messages?.[0];
    const thumbUrl = item.property ? getPropertyImage(item.property) : null;
    const timeStr = lastMessage?.createdAt
      ? new Date(lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';

    return (
      <TouchableOpacity
        onPress={() =>
          navigation.navigate('RentalsChatRoom', {
            chatId: item.id || item._id,
            property: item.property,
            otherUser,
          })
        }
        activeOpacity={0.75}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingVertical: 14,
          backgroundColor: '#FFFFFF',
          borderBottomWidth: 1,
          borderBottomColor: '#F1F5F9',
        }}
      >
        {/* Property thumbnail */}
        <View style={{ width: 56, height: 56, borderRadius: 14, overflow: 'hidden', backgroundColor: '#F1F5F9', marginRight: 14 }}>
          {thumbUrl ? (
            <Image
              source={{ uri: thumbUrl }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF2FF' }}>
              <Ionicons name="home-outline" size={24} color="#083281" />
            </View>
          )}
        </View>

        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
            <Text style={{ fontWeight: '700', fontSize: 14, color: '#1E293B', flex: 1 }} numberOfLines={1}>
              {item.property?.title || t('rentalschats_property_inquiry_fallback')}
            </Text>
            {timeStr ? (
              <Text style={{ fontSize: 11, color: '#94A3B8', marginLeft: 8 }}>{timeStr}</Text>
            ) : null}
          </View>

          <Text style={{ fontSize: 12, color: '#083281', fontWeight: '600', marginBottom: 3 }}>
            {isOwner
              ? t('rentalschats_enquiry_from').replace('{name}', otherUser?.name || t('rentalschats_tenant_fallback'))
              : t('rentalschats_owner_prefix').replace('{name}', otherUser?.name || t('rentalschats_landlord_fallback'))}
          </Text>

          <Text style={{ fontSize: 13, color: '#64748B' }} numberOfLines={1}>
            {lastMessage?.text || t('rentalschats_start_conversation')}
          </Text>
        </View>

        <View style={{ marginLeft: 8 }}>
          <Ionicons name="chevron-forward" size={16} color="#CBD5E1" />
        </View>
      </TouchableOpacity>
    );
  };

  const renderVisitRequest = (booking) => (
    <View
      key={booking.id}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 12,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
      }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
        <Ionicons name="calendar-outline" size={18} color="#083281" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', fontSize: 13, color: '#1E293B' }}>
          {t('rentalschats_visit_requested').replace('{date}', booking.date).replace('{time}', booking.time)}
        </Text>
        <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>{t('rentalschats_status_prefix').replace('{status}', booking.status)}</Text>
      </View>
    </View>
  );

  const handleBack = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main', { screen: 'RentalsHome' }));

  if (!user) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
          <BackButton onPress={handleBack} style={{ alignSelf: 'flex-start' }} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="person-outline" size={56} color="#CBD5E1" />
          <Text style={{ color: '#64748B', fontWeight: '600', marginTop: 16, fontSize: 15 }}>{t('rentalschats_login_required')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      {/* Header */}
      <View style={{
        paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
        shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
        flexDirection: 'row', alignItems: 'center',
      }}>
        <BackButton onPress={handleBack} style={{ marginRight: 12 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: '#1E293B' }}>
            {scopedProperty ? t('rentalschats_leads_title') : t('rentalschats_chats_title')}
          </Text>
          <Text style={{ fontSize: 13, color: '#64748B', marginTop: 2 }} numberOfLines={1}>
            {scopedProperty
              ? scopedProperty.title
              : `${chats.length} ${chats.length === 1 ? t('rentalschats_active_conversation') : t('rentalschats_active_conversations')}`}
          </Text>
        </View>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color="#083281" />
        </View>
      ) : filteredChats.length === 0 && visitRequests.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
          <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
            <Ionicons name="chatbubbles-outline" size={40} color="#083281" />
          </View>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#1E293B', textAlign: 'center' }}>
            {scopedProperty ? t('rentalschats_empty_leads_title') : t('rentalschats_empty_chats_title')}
          </Text>
          <Text style={{ fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: 8, lineHeight: 20 }}>
            {scopedProperty
              ? t('rentalschats_empty_leads_body')
              : t('rentalschats_empty_chats_body')}
          </Text>
          {!scopedProperty && (
            <TouchableOpacity
              onPress={() => navigation.navigate('RentalsHome')}
              style={{ marginTop: 24, backgroundColor: '#083281', paddingHorizontal: 28, paddingVertical: 12, borderRadius: 14 }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{t('rentalschats_browse_properties')}</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filteredChats}
          showsVerticalScrollIndicator={false}
          keyExtractor={(item, idx) => item.id || item._id || `chat-${idx}`}
          renderItem={renderChatItem}
          ListHeaderComponent={
            visitRequests.length > 0 ? (
              <View>
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#64748B', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>
                  {t('rentalschats_visit_requests_header').replace('{count}', visitRequests.length)}
                </Text>
                {visitRequests.map(renderVisitRequest)}
                {filteredChats.length > 0 && (
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#64748B', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>
                    {t('rentalschats_chats_header')}
                  </Text>
                )}
              </View>
            ) : null
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#083281']} tintColor="#083281" />
          }
        />
      )}
    </SafeAreaView>
  );
}
