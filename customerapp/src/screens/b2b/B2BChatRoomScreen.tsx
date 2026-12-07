import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, Alert, FlatList } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { colors, globalStyles } from './b2bStyles';
import apiClient from '../../api/client';
import { useResponsive } from '../../lib/useResponsive';
import { BackButton } from '../../components/BackButton';
import { b2bApi } from './b2bApi';

// The owner-side reply screen for a single customer thread — GET/POST
// /b2b/:id/chat/:customerId (owner-only, ownership-checked on the backend).
// Opened from MyB2BChatsScreen's inbox list.
export default function B2BChatRoomScreen({ route, navigation }: any) {
  const { businessId, businessName, customerId, customerName } = route.params || {};
  const insets = useSafeAreaInsets();
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;

  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const fetchMessages = useCallback(async () => {
    try {
      setMessages(await b2bApi.chatWithBuyer(businessId, customerId));
      setLoadError(false);
    } catch (error) {
      console.error('Error fetching B2B thread:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [businessId, customerId]);

  // Loaded on opening and then every few seconds while the thread is open,
  // so the buyer's next message appears without leaving the screen.
  useEffect(() => {
    if (!businessId || !customerId) return;
    fetchMessages();
    const timer = setInterval(fetchMessages, 6000);
    return () => clearInterval(timer);
  }, [fetchMessages, businessId, customerId]);

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    const text = input.trim();
    setSending(true);
    try {
      const sent = await b2bApi.sendToBuyer(businessId, customerId, text);
      setMessages((prev) => (prev.some((row) => row.id === sent.id) ? prev : [...prev, sent]));
      setInput('');
    } catch (error) {
      console.error('Error sending B2B reply:', error);
      Alert.alert('Message not sent', (error as any)?.response?.data?.message || 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  if (!businessId || !customerId) {
    return (
      <View style={[globalStyles.container, { alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
        <LucideIcon name="AlertCircle" size={40} color={colors.textMuted} />
        <Text style={[globalStyles.heading2, { marginTop: 12, textAlign: 'center' }]}>Chat not found</Text>
        <TouchableOpacity style={[globalStyles.btnPrimary, { marginTop: 20, paddingHorizontal: 24 }]} onPress={() => navigation.goBack()}>
          <Text style={globalStyles.btnPrimaryText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={globalStyles.container} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={[styles.header, centerOnTablet]}>
          <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 12 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerName} numberOfLines={1}>{customerName || 'Customer'}</Text>
            <Text style={styles.headerSub} numberOfLines={1}>{businessName}</Text>
          </View>
        </View>

        {loading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <FlatList
            style={[styles.body, centerOnTablet]}
            contentContainerStyle={{ padding: 15, flexGrow: 1 }}
            data={messages}
            keyExtractor={(item, index) => item.id || index.toString()}
            renderItem={({ item }) => {
              // Inverted from the customer's own view of this same thread —
              // here "mine" is the OWNER's reply (isUser: false).
              const isMine = !item.isUser;
              return (
                <View style={[styles.bubble, isMine ? styles.myBubble : styles.theirBubble]}>
                  <Text style={[globalStyles.text, isMine ? { color: '#fff' } : { color: colors.textMain }]}>
                    {item.text}
                  </Text>
                </View>
              );
            }}
            ListEmptyComponent={
              loadError ? (
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' }}
                  onPress={fetchMessages}
                >
                  <LucideIcon name="AlertTriangle" size={16} color={colors.danger} />
                  <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600' }}>Couldn't load messages. Tap to retry.</Text>
                </TouchableOpacity>
              ) : (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <LucideIcon name="MessageSquare" size={48} color={colors.textLight} />
                  <Text style={[globalStyles.textMuted, { marginTop: 12 }]}>No messages yet.</Text>
                </View>
              )
            }
          />
        )}

        <View style={[styles.footer, { paddingBottom: 10 + Math.max(insets.bottom, 10) }, centerOnTablet]}>
          <TextInput
            style={styles.input}
            placeholder="Type a reply..."
            value={input}
            onChangeText={setInput}
            onSubmitEditing={handleSend}
            editable={!sending}
          />
          <TouchableOpacity
            onPress={handleSend}
            disabled={sending}
            style={[styles.sendBtn, sending && { opacity: 0.6 }]}
          >
            {sending ? <ActivityIndicator size="small" color="#fff" /> : <LucideIcon name="Send" size={16} color="#fff" />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    // Light blue with navy text, like the other B2B headers.
    backgroundColor: '#E3EAF8',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerName: {
    color: '#1E3A8A',
    fontWeight: 'bold',
    fontSize: 16,
  },
  headerSub: {
    color: '#475569',
    fontSize: 12,
    marginTop: 1,
  },
  body: {
    flex: 1,
    backgroundColor: colors.background,
  },
  bubble: {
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
  myBubble: {
    backgroundColor: colors.primary,
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    backgroundColor: '#fff',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: '#fff',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    height: 44,
    fontSize: 14,
    color: colors.textMain,
    backgroundColor: colors.background,
    marginRight: 10,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
