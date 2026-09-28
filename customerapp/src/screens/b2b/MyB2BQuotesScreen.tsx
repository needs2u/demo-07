import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { useNavigation } from '@react-navigation/native';
import apiClient from '../../api/client';
import { globalStyles, colors } from './b2bStyles';
import { useResponsive } from '../../lib/useResponsive';

export default function MyB2BQuotesScreen() {
  const navigation = useNavigation<any>();
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const [quotes, setQuotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  // Same fix as B2BHomeScreen's loadError banner — a failed load previously
  // looked identical to "you genuinely have zero leads."
  const [loadError, setLoadError] = useState(false);

  const fetchMyQuotes = async () => {
    try {
      const response = await apiClient.get('/b2b/my-quotes');
      setQuotes(response.data);
      setLoadError(false);
    } catch (error) {
      console.error('Error fetching quotes', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchMyQuotes();
    });
    return unsubscribe;
  }, [navigation]);

  const handleWhatsApp = (phone: string, customerName: string, businessName: string) => {
    if (!phone) {
      Alert.alert('No Phone Number', 'This customer did not provide a phone number.');
      return;
    }
    const msg = `Hi ${customerName}, I am reaching out regarding your quote request for ${businessName} on the app.`;
    // Customer phone is stored as a bare 10-digit local number (see
    // RegisterScreen's OTP flow) — WhatsApp's deep link needs the full
    // international format (country code, no '+') or it silently fails to
    // resolve the chat instead of opening it.
    const digits = phone.replace(/[^0-9]/g, '');
    const waNumber = digits.length === 10 ? `91${digits}` : digits;
    const url = `whatsapp://send?phone=${waNumber}&text=${encodeURIComponent(msg)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Make sure WhatsApp is installed on your device');
    });
  };

  const handleCall = (phone: string) => {
    if (!phone) {
      Alert.alert('No Phone Number', 'This customer did not provide a phone number.');
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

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
        <Text style={globalStyles.heading}>My Quotes & Leads</Text>
      </View>

      {loadError && (
        <TouchableOpacity
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 10, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' }}
          onPress={fetchMyQuotes}
        >
          <LucideIcon name="AlertTriangle" size={18} color={colors.danger} />
          <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600', flex: 1 }}>Couldn't load your leads. Tap to retry.</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={quotes}
        style={centerOnTablet}
        contentContainerStyle={{ padding: 20 }}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <View style={[globalStyles.card, { marginBottom: 15, padding: 15 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={globalStyles.heading2}>{item.customer?.name}</Text>
                <Text style={globalStyles.textMuted}>For: {item.business?.name}</Text>
              </View>
              <View style={{
                backgroundColor: item.status === 'Pending' ? '#FFF5F5' : '#F0FDF4',
                paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12,
              }}>
                <Text style={{
                  color: item.status === 'Pending' ? '#E53E3E' : '#16A34A',
                  fontSize: 12, fontWeight: 'bold',
                }}>{item.status}</Text>
              </View>
            </View>
            
            <View style={{ backgroundColor: '#F7FAFC', padding: 12, borderRadius: 8, marginTop: 10 }}>
              <Text style={{ color: colors.textMain, fontStyle: 'italic' }}>"{item.message}"</Text>
            </View>

            <View style={{ flexDirection: 'row', marginTop: 15, gap: 10 }}>
              <TouchableOpacity 
                style={[globalStyles.btnOutline, { paddingVertical: 8, flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }]}
                onPress={() => handleCall(item.customer?.phone)}
              >
                <View style={{ marginRight: 6 }}>
                  <LucideIcon name="Phone" size={16} color={colors.textMain} />
                </View>
                <Text style={[globalStyles.btnOutlineText, { fontSize: 13 }]}>Call</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[globalStyles.btnPrimary, { paddingVertical: 8, flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', backgroundColor: '#25D366', borderColor: '#25D366' }]}
                onPress={() => handleWhatsApp(item.customer?.phone, item.customer?.name, item.business?.name)}
              >
                <View style={{ marginRight: 6 }}>
                  <LucideIcon name="MessageSquare" size={16} color="#fff" />
                </View>
                <Text style={[globalStyles.btnPrimaryText, { fontSize: 13, color: '#fff' }]}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          loadError ? null : (
            <View style={{ alignItems: 'center', marginTop: 50 }}>
              <LucideIcon name="MessageSquare" size={60} color={colors.textLight} />
              <Text style={[globalStyles.textMuted, { marginTop: 15 }]}>You don't have any leads or quotes yet.</Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}
