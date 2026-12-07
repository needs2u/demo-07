import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LucideIcon } from '../components/LucideIcon';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import apiClient from '../api/client';
import { useResponsive } from '../lib/useResponsive';
import { BackButton } from '../components/BackButton';
import { openPgNotification } from '../lib/pgNotification';

export const NotificationScreen: React.FC<RootStackScreenProps<'Notifications'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const { user } = useStore(
    useShallow((state) => ({ user: state.user }))
  );
  const [notifications, setNotifications] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const res = await apiClient.get(`/notifications/user/${user.id}`);
      setNotifications(res.data);
    } catch (err) {
      console.log('Error fetching notifications:', err);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [user]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchNotifications();
    setRefreshing(false);
  };

  const handleMarkAsRead = async (id: string) => {
    try {
      // Optimistically update UI
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
      await apiClient.patch(`/notifications/${id}/read`);
    } catch (err) {
      console.log('Error marking as read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!user) return;
    try {
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      await apiClient.patch(`/notifications/user/${user.id}/read-all`);
    } catch (err) {
      console.log('Error marking all as read:', err);
    }
  };

  // A notification that says what it is about opens that thing: the same
  // destinations a tapped push notification goes to. Older notifications
  // carry nothing and are only marked as read.
  const openTarget = (data: any) => {
    if (!data || typeof data !== 'object') return;
    const nav = navigation as any;
    if (data.bookingId) {
      nav.navigate('LiveTracking', { bookingId: data.bookingId });
    } else if (data.type === 'b2b_quote') {
      const mode = data.audience === 'owner' ? 'owner' : 'buyer';
      if (data.quoteId) nav.navigate('B2BEnquiryDetail', { quoteId: String(data.quoteId), mode });
      else nav.navigate('B2BEnquiries', { mode });
    } else if (data.type === 'b2b_chat' && data.businessId) {
      if (data.audience === 'owner' && data.customerId) {
        nav.navigate('B2BChatRoom', { businessId: String(data.businessId), businessName: data.businessName, customerId: String(data.customerId), customerName: data.customerName });
      } else {
        nav.navigate('B2BProfile', { id: String(data.businessId) });
      }
    } else if (data.type === 'pg') {
      openPgNotification((screen, params) => nav.navigate(screen, params), data);
    } else if (data.type === 'b2b_listing') {
      nav.navigate('MyB2BBusinesses');
    } else if (data.type === 'b2b_review') {
      nav.navigate('B2BCollection', { mode: 'receivedReviews' });
    }
  };

  const getIconForType = (type: string) => {
    switch (type) {
      case 'booking': return 'CalendarCheck';
      case 'promo': return 'Tag';
      case 'system': return 'Info';
      default: return 'Bell';
    }
  };

  const getIconColor = (type: string) => {
    switch (type) {
      case 'booking': return '#2CA01C'; // Emerald
      case 'promo': return '#f59e0b'; // Amber
      case 'system': return '#083281'; // Blue
      default: return '#64748b'; // Slate
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 12 }} />
          <Text className="text-slate-800 font-extrabold text-lg">Notifications</Text>
        </View>
        
        {notifications.some(n => !n.isRead) && (
          <TouchableOpacity onPress={handleMarkAllAsRead}>
            <Text className="text-primary-brand font-bold text-xs">Mark all read</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        className="flex-1 px-5 pt-4"
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#063970" />}
      >
        {notifications.length === 0 ? (
          <View className="items-center justify-center py-20 mt-10">
            <View className="bg-slate-100 p-6 rounded-full mb-4">
              <LucideIcon name="BellOff" size={40} color="#94a3b8" />
            </View>
            <Text className="text-slate-800 font-extrabold text-base mb-2">No Notifications Yet</Text>
            <Text className="text-slate-400 text-sm text-center px-4">When you book services or receive updates, they will appear here.</Text>
          </View>
        ) : (
          <View className="space-y-3 pb-10">
            {notifications.map((item) => (
              <TouchableOpacity 
                key={item.id}
                activeOpacity={0.7}
                onPress={() => {
                  if (!item.isRead) handleMarkAsRead(item.id);
                  openTarget((item as any).data);
                }}
                className={`flex-row p-4 rounded-2xl border ${
                  item.isRead ? 'bg-white border-slate-100' : 'bg-primary-50/50 border-[#083281]'
                }`}
              >
                <View className="mr-4 mt-1">
                  <View className={`w-10 h-10 rounded-full items-center justify-center ${
                    item.isRead ? 'bg-slate-100' : 'bg-white'
                  }`}>
                    <LucideIcon name={getIconForType(item.type)} size={20} color={getIconColor(item.type)} />
                  </View>
                </View>
                <View className="flex-1">
                  <View className="flex-row justify-between items-start mb-1">
                    <Text className={`font-bold flex-1 mr-2 ${item.isRead ? 'text-slate-700' : 'text-slate-900'}`}>
                      {item.title}
                    </Text>
                    <Text className="text-slate-400 text-xs font-medium">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <Text className={`text-sm leading-5 ${item.isRead ? 'text-slate-500' : 'text-slate-700 font-medium'}`}>
                    {item.message}
                  </Text>
                </View>
                {!item.isRead && (
                  <View className="w-2.5 h-2.5 rounded-full bg-[#083281] absolute top-4 right-4" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default NotificationScreen;
