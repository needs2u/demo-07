import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Modal, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Linking, FlatList } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { colors, globalStyles } from './b2bStyles';
import apiClient, { resolveImageUrl, resolveThumbnailUrl } from '../../api/client';
import { useResponsive } from '../../lib/useResponsive';

export default function B2BProfileScreen({ route, navigation }: any) {
  const { business: b } = route.params || {};
  const { isTablet, layout } = useResponsive();
  const insets = useSafeAreaInsets();
  const [showQuote, setShowQuote] = useState(false);
  const [showChat, setShowChat] = useState(false);

  const [quoteMessage, setQuoteMessage] = useState('');
  const [loadingQuote, setLoadingQuote] = useState(false);

  // Chat State
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);
  // A failed fetch here previously looked identical to "genuinely no
  // messages yet" — the empty-state below showed a fake canned "Hi! How can
  // we help you today?" bubble even when the request itself had errored.
  const [chatLoadError, setChatLoadError] = useState(false);

  useEffect(() => {
    if (showChat && b?.id) {
      fetchChatMessages();
    }
  }, [showChat]);

  // Records a profile view server-side (drives the owner's "Profile Views"
  // dashboard stat, which was previously always 0 — nothing anywhere ever
  // incremented it). Fire-and-forget: a failure here shouldn't block or
  // otherwise affect viewing the profile itself.
  useEffect(() => {
    if (b?.id) {
      apiClient.post(`/b2b/${b.id}/view`).catch(() => {});
    }
  }, [b?.id]);

  if (!b) {
    return (
      <View style={[globalStyles.container, { alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
        <LucideIcon name="AlertCircle" size={40} color={colors.textMuted} />
        <Text style={[globalStyles.heading2, { marginTop: 12, textAlign: 'center' }]}>Business not found</Text>
        <TouchableOpacity style={[globalStyles.btnPrimary, { marginTop: 20, paddingHorizontal: 24 }]} onPress={() => navigation.goBack()}>
          <Text style={globalStyles.btnPrimaryText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const fetchChatMessages = async () => {
    try {
      const res = await apiClient.get(`/b2b/${b.id}/chat`);
      setChatMessages(res.data);
      setChatLoadError(false);
    } catch (error) {
      console.error('Error fetching chat:', error);
      setChatLoadError(true);
    }
  };

  const handleSendChat = async () => {
    if (!chatInput.trim()) return;
    try {
      const res = await apiClient.post(`/b2b/${b.id}/chat`, { text: chatInput });
      setChatMessages([...chatMessages, res.data]);
      setChatInput('');
    } catch (error) {
      console.error('Error sending chat:', error);
      Alert.alert('Error', 'Failed to send message');
    }
  };

  const handleRequestQuote = async () => {
    if (!b.id) {
      Alert.alert('Error', 'Cannot request quote for dummy business.');
      return;
    }
    if (!quoteMessage.trim()) {
      Alert.alert('Error', 'Please enter your requirements.');
      return;
    }

    setLoadingQuote(true);
    try {
      await apiClient.post(`/b2b/${b.id}/quote`, { message: quoteMessage.trim() });
      Alert.alert('Success', 'Your quote request has been sent to the business owner.');
      setShowQuote(false);
      setQuoteMessage('');
    } catch (error) {
      console.error('Error sending quote:', error);
      Alert.alert('Error', 'Failed to send quote request. Please try again.');
    } finally {
      setLoadingQuote(false);
    }
  };

  const handleOpenBrochure = () => {
    const url = resolveImageUrl(b.brochure);
    if (!url) {
      Alert.alert('No Brochure', 'This business has not uploaded a brochure yet.');
      return;
    }
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Failed to open brochure.');
    });
  };

  const handleWhatsApp = () => {
    if (!b.phone && !b.altPhone) {
      Alert.alert('No Phone Number', 'This business has not provided a phone number.');
      return;
    }
    const openWA = (phoneNumber: string) => {
      const msg = `Hi ${b.name}, I found your business on the app and would like to connect.`;
      const digits = phoneNumber.replace(/[^0-9]/g, '');
      const waNumber = digits.length === 10 ? `91${digits}` : digits;
      const url = `whatsapp://send?phone=${waNumber}&text=${encodeURIComponent(msg)}`;
      Linking.openURL(url).catch(() => {
        Alert.alert('Error', 'Make sure WhatsApp is installed on your device');
      });
    };

    if (b.phone && b.altPhone) {
      Alert.alert(
        'WhatsApp Contact',
        'Choose a number to contact:',
        [
          { text: `Primary (${b.phone})`, onPress: () => openWA(b.phone) },
          { text: `Alternative (${b.altPhone})`, onPress: () => openWA(b.altPhone) },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    } else {
      openWA(b.phone || b.altPhone);
    }
  };

  return (
    <View style={globalStyles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Banner */}
        <View style={[styles.bannerContainer, isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined]}>
          {/* Was `b.image` — that field doesn't exist on B2BBusiness at all
              (the real field is the plural `images` array), so this banner
              was always blank regardless of what the owner uploaded. */}
          <Image source={{ uri: resolveImageUrl(b.images?.[0]) || undefined }} style={styles.banner} contentFit="cover" />
          <TouchableOpacity style={[styles.backBtn, { top: 12 + insets.top }]} onPress={() => navigation.goBack()}>
            <LucideIcon name="ArrowLeft" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Content */}
        <View style={styles.content}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={styles.title}>{b.name}</Text>
                {b.isVerified && <LucideIcon name="CheckCircle" size={20} color={colors.success} />}
              </View>
              <Text style={styles.category}>{b.category}</Text>
            </View>
          </View>

          <View style={styles.statsGrid}>
            {/* Hidden until there's a real review to show — see
                B2BBusinessCard.tsx for why (no real review system exists,
                so a fresh listing genuinely has 0 rating / 0 reviews now,
                not a fabricated 4.5+ default). */}
            {b.reviews > 0 && (
              <View style={styles.statItem}>
                <LucideIcon name="Star" size={20} color={colors.warning} fill={colors.warning} />
                <Text style={styles.statValue}>{Number(b.rating || 0).toFixed(1)} <Text style={{fontSize: 12, fontWeight: 'normal'}}>({b.reviews})</Text></Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.statItem}
              disabled={!b.location}
              onPress={() => {
                // Real coordinates when the poster used "Use Current
                // Location" — falls back to a text search only when they
                // typed the address manually with no GPS fix behind it.
                const url = (b.lat != null && b.lng != null)
                  ? `https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}`
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.location)}`;
                Linking.openURL(url).catch(() => {});
              }}
            >
              <LucideIcon name="MapPin" size={20} color={colors.primary} />
              <Text style={styles.statValue}>{b.location}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity style={[globalStyles.btnOutline, { flex: 1, paddingVertical: 10, borderColor: '#25D366', flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }]} onPress={handleWhatsApp}>
              <View style={{ marginRight: 8 }}>
                <LucideIcon name="MessageSquare" size={20} color="#25D366" />
              </View>
              <Text style={[globalStyles.btnOutlineText, { color: '#25D366' }]}>WhatsApp</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[globalStyles.btnOutline, { flex: 1, paddingVertical: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }]} onPress={() => setShowChat(true)}>
              <View style={{ marginRight: 8 }}>
                <LucideIcon name="MessageSquare" size={20} color={colors.textMain} />
              </View>
              <Text style={globalStyles.btnOutlineText}>In-App Chat</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[globalStyles.btnPrimary, { flex: 1, paddingVertical: 10 }]} onPress={() => setShowQuote(true)}>
              <Text style={globalStyles.btnPrimaryText}>Request Quote</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <Text style={globalStyles.heading2}>About Us</Text>
            <Text style={globalStyles.textMuted}>
              {b.description || 'This business has not added a description yet.'}
            </Text>
          </View>

          {b.brochure && (
            <View style={styles.section}>
              <Text style={globalStyles.heading2}>Downloadables</Text>
              <TouchableOpacity style={styles.downloadItem} onPress={handleOpenBrochure}>
                <LucideIcon name="FileText" size={24} color={colors.primary} />
                <Text style={styles.downloadText}>Business Brochure</Text>
                <View style={{ marginLeft: 'auto' }}>
                  <LucideIcon name="Download" size={20} color={colors.textMain} />
                </View>
              </TouchableOpacity>
            </View>
          )}

          <View style={{ height: 40 }} />
        </View>
      </ScrollView>

      {/* Quote Modal */}
      <Modal visible={showQuote} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
              <Text style={globalStyles.heading2}>Request Quote</Text>
              <TouchableOpacity onPress={() => setShowQuote(false)}>
                <LucideIcon name="X" size={28} color={colors.textMain} />
              </TouchableOpacity>
            </View>
            <Text style={globalStyles.textMuted}>Send your requirements to {b.name}. They will receive your contact details automatically.</Text>
            
            <TextInput 
              style={[styles.input, { height: 120, marginTop: 20, textAlignVertical: 'top' }]} 
              placeholder="Describe what you need..." 
              multiline 
              value={quoteMessage}
              onChangeText={setQuoteMessage}
            />
            
            <TouchableOpacity 
              style={[globalStyles.btnPrimary, { marginTop: 20 }]} 
              onPress={handleRequestQuote}
              disabled={loadingQuote}
            >
              {loadingQuote ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={globalStyles.btnPrimaryText}>Send Request</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Chat Modal */}
      <Modal visible={showChat} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={[styles.modalContent, { height: '80%', padding: 0 }]}>
            <View style={styles.chatHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={styles.onlineIndicator} />
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>{b.name}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowChat(false)}>
                <LucideIcon name="X" size={28} color="#fff" />
              </TouchableOpacity>
            </View>
            
            <FlatList
              style={styles.chatBody}
              contentContainerStyle={{ padding: 15 }}
              data={chatMessages}
              keyExtractor={(item, index) => item.id || index.toString()}
              renderItem={({ item }) => {
                const isMine = item.isUser;
                return (
                  <View style={[styles.chatBubble, isMine ? styles.myChatBubble : styles.theirChatBubble]}>
                    <Text style={[globalStyles.text, isMine ? { color: '#fff' } : { color: colors.textMain }]}>
                      {item.text}
                    </Text>
                  </View>
                );
              }}
              ListEmptyComponent={
                chatLoadError ? (
                  <TouchableOpacity
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' }}
                    onPress={fetchChatMessages}
                  >
                    <LucideIcon name="AlertTriangle" size={16} color={colors.danger} />
                    <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600' }}>Couldn't load messages. Tap to retry.</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={[styles.chatBubble, styles.theirChatBubble, { alignSelf: 'center' }]}>
                    <Text style={[globalStyles.text, { color: colors.textMain }]}>Hi! How can we help you today?</Text>
                  </View>
                )
              }
            />

            <View style={styles.chatFooter}>
              <TextInput 
                style={styles.chatInput} 
                placeholder="Type a message..." 
                value={chatInput}
                onChangeText={setChatInput}
                onSubmitEditing={handleSendChat}
              />
              <TouchableOpacity onPress={handleSendChat} style={[styles.chatSendBtn, { justifyContent: 'center', alignItems: 'center', backgroundColor: colors.primary, width: 40, height: 40, borderRadius: 20 }]}>
                <LucideIcon name="Send" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerContainer: {
    height: 250,
    width: '100%',
    position: 'relative',
  },
  banner: {
    width: '100%',
    height: '100%',
  },
  backBtn: {
    position: 'absolute',
    top: 50,
    left: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -30,
    padding: 24,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textMain,
  },
  category: {
    color: colors.primary,
    fontWeight: '600',
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
    justifyContent: 'space-between',
  },
  statItem: {
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.textMain,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 25,
  },
  section: {
    marginBottom: 25,
  },
  downloadItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 10,
    gap: 12,
  },
  downloadText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMain,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    maxHeight: '80%',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
    color: colors.textMain,
    backgroundColor: colors.background,
    marginBottom: 12,
  },
  chatHeader: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  onlineIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  chatBody: {
    flex: 1,
    backgroundColor: colors.background,
  },
  chatBubble: {
    padding: 12,
    borderRadius: 16,
    marginBottom: 10,
    maxWidth: '80%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  myChatBubble: {
    backgroundColor: colors.primary,
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  theirChatBubble: {
    backgroundColor: '#fff',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chatFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: '#fff',
    gap: 10,
  },
  chatInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 15,
    fontSize: 14,
    color: colors.textMain,
  },
  chatSendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
