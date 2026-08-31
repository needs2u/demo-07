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
import { getPropertyImage } from './utils/imageUtils';

export default function RentalsChatsScreen({ navigation }) {
  const { user } = useStore();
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

  useEffect(() => { fetchChats(); }, [fetchChats]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchChats();
  }, [fetchChats]);

  const renderChatItem = ({ item }) => {
    const myId = user?.id || user?._id;
    const isOwner = item.ownerId === myId;
    const otherUser = isOwner ? item.enquirer : item.owner;
    const lastMessage = item.messages?.[item.messages.length - 1] || item.messages?.[0];
    const thumbUrl = item.property ? getPropertyImage(item.property) : null;
    const initials = (otherUser?.name || 'U').charAt(0).toUpperCase();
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
              {item.property?.title || 'Property Inquiry'}
            </Text>
            {timeStr ? (
              <Text style={{ fontSize: 11, color: '#94A3B8', marginLeft: 8 }}>{timeStr}</Text>
            ) : null}
          </View>

          <Text style={{ fontSize: 12, color: '#083281', fontWeight: '600', marginBottom: 3 }}>
            {isOwner ? `Enquiry from ${otherUser?.name || 'Tenant'}` : `Owner: ${otherUser?.name || 'Landlord'}`}
          </Text>

          <Text style={{ fontSize: 13, color: '#64748B' }} numberOfLines={1}>
            {lastMessage?.text || 'Start a conversation'}
          </Text>
        </View>

        <View style={{ marginLeft: 8 }}>
          <Ionicons name="chevron-forward" size={16} color="#CBD5E1" />
        </View>
      </TouchableOpacity>
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="person-outline" size={56} color="#CBD5E1" />
        <Text style={{ color: '#64748B', fontWeight: '600', marginTop: 16, fontSize: 15 }}>Please log in to view chats</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      {/* Header */}
      <View style={{
        paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
        shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
      }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: '#1E293B' }}>Property Chats</Text>
        <Text style={{ fontSize: 13, color: '#64748B', marginTop: 2 }}>
          {chats.length} active {chats.length === 1 ? 'conversation' : 'conversations'}
        </Text>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color="#083281" />
        </View>
      ) : chats.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
          <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
            <Ionicons name="chatbubbles-outline" size={40} color="#083281" />
          </View>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#1E293B', textAlign: 'center' }}>No Active Chats</Text>
          <Text style={{ fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: 8, lineHeight: 20 }}>
            Open a property listing and tap the chat button to start an inquiry with the owner.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('RentalsHome')}
            style={{ marginTop: 24, backgroundColor: '#083281', paddingHorizontal: 28, paddingVertical: 12, borderRadius: 14 }}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Browse Properties</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={chats}
          showsVerticalScrollIndicator={false}
          keyExtractor={(item, idx) => item.id || item._id || `chat-${idx}`}
          renderItem={renderChatItem}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#083281']} tintColor="#083281" />
          }
        />
      )}
    </SafeAreaView>
  );
}
