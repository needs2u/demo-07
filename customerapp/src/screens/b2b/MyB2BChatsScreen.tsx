import React, { useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LucideIcon } from '../../components/LucideIcon';
import { colors, globalStyles } from './b2bStyles';
import apiClient from '../../api/client';
import { useResponsive } from '../../lib/useResponsive';

// The owner's "In-App Chat" inbox — one row per customer who has messaged
// any of the owner's businesses (GET /b2b/my-chats). Previously there was
// no screen at all for this: a customer's chat message sent successfully
// but had nowhere for the owner to ever see or reply to it.
export default function MyB2BChatsScreen({ navigation }: any) {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const [threads, setThreads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const fetchThreads = useCallback(async () => {
    try {
      const res = await apiClient.get('/b2b/my-chats');
      setThreads(res.data);
      setLoadError(false);
    } catch (error) {
      console.error('Error fetching B2B chat threads:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchThreads();
    }, [fetchThreads])
  );

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={globalStyles.container}>
      <View style={[{ flexDirection: 'row', alignItems: 'center', padding: 20 }, centerOnTablet]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 15 }}>
          <LucideIcon name="ArrowLeft" size={24} color={colors.textMain} />
        </TouchableOpacity>
        <Text style={globalStyles.heading}>Chats</Text>
      </View>

      {loadError && (
        <TouchableOpacity
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 10, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' }}
          onPress={fetchThreads}
        >
          <LucideIcon name="AlertTriangle" size={18} color={colors.danger} />
          <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600', flex: 1 }}>Couldn't load your chats. Tap to retry.</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={threads}
        style={centerOnTablet}
        contentContainerStyle={{ padding: 20, flexGrow: 1 }}
        keyExtractor={(item) => `${item.businessId}_${item.customerId}`}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[globalStyles.card, { marginBottom: 12, padding: 15, flexDirection: 'row', alignItems: 'center' }]}
            onPress={() => navigation.navigate('B2BChatRoom', {
              businessId: item.businessId,
              businessName: item.businessName,
              customerId: item.customerId,
              customerName: item.customerName,
            })}
          >
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
              <LucideIcon name="User" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={globalStyles.heading2} numberOfLines={1}>{item.customerName}</Text>
                {!!item.lastMessageAt && (
                  <Text style={{ fontSize: 11, color: colors.textLight }}>
                    {new Date(item.lastMessageAt).toLocaleDateString()}
                  </Text>
                )}
              </View>
              <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '600', marginTop: 1 }} numberOfLines={1}>
                {item.businessName}
              </Text>
              <Text style={globalStyles.textMuted} numberOfLines={1}>
                {item.lastMessageIsUser ? '' : 'You: '}{item.lastMessage}
              </Text>
            </View>
            <LucideIcon name="ChevronRight" size={18} color={colors.textLight} />
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          loadError ? null : (
            <View style={{ alignItems: 'center', marginTop: 50 }}>
              <LucideIcon name="MessageSquare" size={60} color={colors.textLight} />
              <Text style={[globalStyles.textMuted, { marginTop: 15 }]}>No customer chats yet.</Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}
