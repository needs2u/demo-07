import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { useNavigation } from '@react-navigation/native';
import apiClient, { resolveImageUrl } from '../../api/client';
import { globalStyles, colors } from './b2bStyles';
import { useResponsive } from '../../lib/useResponsive';

export default function MyB2BBusinessesScreen() {
  const navigation = useNavigation<any>();
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  // A failed load previously looked identical to "you genuinely have zero
  // businesses" — same fix as B2BHomeScreen's loadError banner, so a
  // network blip doesn't read as "all your listings vanished."
  const [loadError, setLoadError] = useState(false);

  const fetchMyBusinesses = async () => {
    try {
      const response = await apiClient.get('/b2b/my-businesses');
      setBusinesses(response.data);
      setLoadError(false);
    } catch (error) {
      console.error('Error fetching my businesses', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchMyBusinesses();
    });
    return unsubscribe;
  }, [navigation]);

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
        <Text style={globalStyles.heading}>My B2B Businesses</Text>
      </View>

      {loadError && (
        <TouchableOpacity
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 10, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' }}
          onPress={fetchMyBusinesses}
        >
          <LucideIcon name="AlertTriangle" size={18} color={colors.danger} />
          <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600', flex: 1 }}>Couldn't load your businesses. Tap to retry.</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={businesses}
        style={centerOnTablet}
        contentContainerStyle={{ padding: 20 }}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <View style={[globalStyles.card, { marginBottom: 15, flexDirection: 'row', padding: 15 }]}>
            <Image
              source={{ uri: resolveImageUrl(item.images?.[0]) || 'https://via.placeholder.com/100' }}
              style={{ width: 80, height: 80, borderRadius: 10, marginRight: 15 }}
            />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={[globalStyles.heading2, { flex: 1 }]} numberOfLines={1}>{item.name}</Text>
                {!item.isVerified && (
                  <View style={{ backgroundColor: '#fffbe8', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: '#fef08a' }}>
                    <Text style={{ fontSize: 10, color: '#ca8a04', fontWeight: 'bold' }}>Pending</Text>
                  </View>
                )}
                {item.isVerified && (
                  <View style={{ backgroundColor: '#f0fdf4', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: '#bbf7d0' }}>
                    <Text style={{ fontSize: 10, color: '#16a34a', fontWeight: 'bold' }}>Verified</Text>
                  </View>
                )}
              </View>
              <Text style={globalStyles.textMuted}>{item.category}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 5 }}>
                <LucideIcon name="MapPin" size={14} color={colors.primary} />
                <Text style={[globalStyles.textMuted, { fontSize: 12, marginLeft: 4 }]}>{item.location}</Text>
              </View>
              <View style={{ flexDirection: 'row', marginTop: 10, gap: 10 }}>
                <TouchableOpacity 
                  style={[globalStyles.btnOutline, { paddingVertical: 6, flex: 1 }]}
                  onPress={() => navigation.navigate('EditB2BBusiness', { business: item })}
                >
                  <Text style={[globalStyles.btnOutlineText, { fontSize: 12 }]}>Edit Details</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[globalStyles.btnPrimary, { paddingVertical: 6, flex: 1 }]}
                  onPress={() => navigation.navigate('MyB2BQuotes')}
                >
                  <Text style={[globalStyles.btnPrimaryText, { fontSize: 12 }]}>View Leads</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={
          loadError ? null : (
            <View style={{ alignItems: 'center', marginTop: 50 }}>
              <LucideIcon name="Briefcase" size={60} color={colors.textLight} />
              <Text style={[globalStyles.textMuted, { marginTop: 15 }]}>You haven't added any businesses yet.</Text>
              <TouchableOpacity
                style={[globalStyles.btnPrimary, { marginTop: 20, paddingHorizontal: 20 }]}
                onPress={() => navigation.navigate('B2BMain')}
              >
                <Text style={globalStyles.btnPrimaryText}>Add New Business</Text>
              </TouchableOpacity>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}
