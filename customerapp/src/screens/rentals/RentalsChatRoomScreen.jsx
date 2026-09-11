import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { io } from 'socket.io-client';
import apiClient, { SOCKET_URL } from '../../api/client';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../../constants/translations';

export default function RentalsChatRoomScreen({ navigation, route }) {
  const { chatId, property, otherUser } = route.params || {};
  const { user } = useStore(useShallow((state) => ({ user: state.user })));
  const { t } = useTranslation();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const flatListRef = useRef(null);
  const socketRef = useRef(null);

  const scrollToBottom = useCallback((animated = true) => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated }), 150);
  }, []);

  // Load message history
  const loadMessages = useCallback(async () => {
    if (!chatId) return;
    try {
      const res = await apiClient.get(`/chat/property/messages/${chatId}`);
      const rawList = Array.isArray(res.data) ? res.data : (res.data?.messages || res.data?.data || []);
      if (Array.isArray(rawList)) {
        setMessages((prev) => {
          // Keep local optimistic messages that haven't been returned by the server yet
          const pendingOptimistic = prev.filter(
            (m) => m._optimistic && !rawList.some((s) => s.text === m.text || (s.id && s.id === m.id))
          );
          return [...rawList, ...pendingOptimistic];
        });
      }
    } catch (err) {
      console.warn('[Chat] Failed to load messages:', err?.message);
    } finally {
      setIsLoading(false);
    }
  }, [chatId]);

  // Setup socket & polling fallback
  useEffect(() => {
    if (!user || !chatId) {
      setIsLoading(false);
      return;
    }

    loadMessages();

    // 4-second polling fallback so messages update even if socket is disconnected
    const interval = setInterval(() => {
      loadMessages();
    }, 4000);

    // Server only ever emits 'receive_property_message' (see
    // server.ts/chat.ts) — the other event names below were never actually
    // sent by anything, dead listeners kept "just in case". The auth token
    // is passed at connect time so the server can attribute this socket to
    // a real user (see server.ts's io.use middleware) instead of trusting
    // whatever senderId a message payload claims.
    const authHeader = apiClient.defaults.headers.common['Authorization'];
    const token = typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '') : undefined;
    const socket = io(SOCKET_URL, {
      transports: ['polling', 'websocket'],
      auth: token ? { token } : undefined,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('join_property_chat', chatId);
    });

    socket.on('disconnect', () => setIsConnected(false));

    const handleIncomingMessage = (newMessage) => {
      if (!newMessage) return;
      setMessages((prev) => {
        const msgId = newMessage.id || newMessage._id;
        const msgText = newMessage.text || newMessage.message;
        const exists = prev.some(
          (m) => (msgId && (m.id === msgId || m._id === msgId)) || (m._optimistic && m.text === msgText)
        );
        if (exists) {
          return prev.map((m) =>
            m._optimistic && m.text === msgText ? { ...newMessage, text: msgText, _optimistic: false } : m
          );
        }
        return [...prev, { ...newMessage, text: msgText }];
      });
      scrollToBottom();
    };

    socket.on('receive_property_message', handleIncomingMessage);

    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, [user, chatId]);

  const sendMessage = async () => {
    const text = inputText.trim();
    if (!text || !user || isSending) return;

    setInputText('');
    setIsSending(true);

    // Optimistic message shown immediately
    const myId = user.id || user._id;
    const optimisticId = `opt-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const optimistic = {
      id: optimisticId,
      chatId,
      senderId: myId,
      text,
      createdAt: nowIso,
      _optimistic: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    scrollToBottom();

    // Sent over REST only now — this used to ALSO emit over the socket
    // (send_property_message), and both paths independently created their
    // own PropertyMessage row + broadcast, so every message sent showed up
    // twice (the sender's optimistic bubble reconciled with whichever
    // broadcast arrived first, and the second — a different message id —
    // landed as a brand-new duplicate). The socket connection is still
    // used for *receiving* the other party's messages in real time
    // (receive_property_message above); sending only ever needs one path,
    // and REST is the one the backend actually authenticates/validates
    // chat membership on (see routes/chat.ts).
    try {
      const res = await apiClient.post('/chat/property/send', { chatId, text });
      const confirmedMsg = res.data && typeof res.data === 'object' ? res.data : null;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === optimisticId ? { ...(confirmedMsg || m), _optimistic: false } : m
        )
      );
    } catch (err) {
      console.warn('[Chat] Failed to send message:', err?.response?.data || err?.message);
      // Drop the optimistic bubble rather than leaving a message that
      // looks sent but never actually reached the other party.
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      Alert.alert(t('error') || 'Error', err?.response?.data?.message || 'Could not send message. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const renderMessage = ({ item }) => {
    const myId = String(user?.id || user?._id || '');
    const msgSenderId = String(item.senderId?.id || item.senderId?._id || item.senderId || '');
    const isMe = Boolean(myId && msgSenderId && myId === msgSenderId);

    const timeString = item.createdAt
      ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return (
      <View style={{ flexDirection: 'row', marginBottom: 16, justifyContent: isMe ? 'flex-end' : 'flex-start' }}>
        {!isMe && (
          <View style={{
            width: 34, height: 34, borderRadius: 17,
            backgroundColor: '#EEF2FF',
            alignItems: 'center', justifyContent: 'center',
            marginRight: 8, marginTop: 'auto',
          }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#083281' }}>
              {(otherUser?.name || 'O').charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={{
          maxWidth: '75%',
          paddingHorizontal: 14, paddingVertical: 10,
          borderRadius: 18,
          borderBottomRightRadius: isMe ? 4 : 18,
          borderBottomLeftRadius: isMe ? 18 : 4,
          backgroundColor: isMe ? '#083281' : '#FFFFFF',
          borderWidth: isMe ? 0 : 1,
          borderColor: '#F1F5F9',
          shadowColor: '#000',
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 2,
        }}>
          <Text style={{ fontSize: 14, color: isMe ? '#FFFFFF' : '#1E293B', lineHeight: 20 }}>
            {item.text}
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 4 }}>
            <Text style={{ fontSize: 10, color: isMe ? 'rgba(255,255,255,0.75)' : '#94A3B8' }}>
              {timeString}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  if (!chatId) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
        <Ionicons name="chatbubble-ellipses-outline" size={56} color="#CBD5E1" />
        <Text style={{ color: '#94A3B8', marginTop: 16, fontWeight: '600' }}>{t('rentalschatroom_unavailable')}</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ marginTop: 20, paddingHorizontal: 24, paddingVertical: 10, backgroundColor: '#083281', borderRadius: 12 }}
        >
          <Text style={{ color: '#fff', fontWeight: '700' }}>{t('rentalsdetail_go_back')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={{
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 16, paddingVertical: 12,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
        shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 3,
      }}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}
        >
          <Ionicons name="arrow-back" size={20} color="#1E293B" />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', fontSize: 15, color: '#1E293B' }} numberOfLines={1}>
            {otherUser?.name || t('rentalschatroom_owner_fallback')}
          </Text>
          <Text style={{ fontSize: 12, color: '#083281', fontWeight: '600', marginTop: 1 }} numberOfLines={1}>
            {property?.title || t('rentalschats_property_inquiry_fallback')}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0FDF4', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: '#DCFCE7' }}>
          <View style={{
            width: 6, height: 6, borderRadius: 3,
            backgroundColor: '#22C55E',
            marginRight: 5,
          }} />
          <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803D' }}>{t('rentalschatroom_active')}</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {isLoading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color="#083281" />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item, idx) => item.id || item._id || `msg-${idx}`}
            renderItem={renderMessage}
            contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16, paddingBottom: 8 }}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollToBottom(false)}
            ListEmptyComponent={
              <View style={{ alignItems: 'center', marginTop: 60 }}>
                <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                  <Ionicons name="chatbubble-ellipses-outline" size={36} color="#083281" />
                </View>
                <Text style={{ color: '#64748B', fontWeight: '600', fontSize: 15 }}>{t('rentalschatroom_start_conversation')}</Text>
                <Text style={{ color: '#94A3B8', fontSize: 13, marginTop: 6, textAlign: 'center', paddingHorizontal: 32 }}>
                  {t('rentalschatroom_start_conversation_body')}
                </Text>
              </View>
            }
          />
        )}

        {/* Input Bar */}
        <View style={{
          flexDirection: 'row', alignItems: 'flex-end',
          paddingHorizontal: 16, paddingVertical: 10,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1, borderTopColor: '#F1F5F9',
        }}>
          <View style={{
            flex: 1, flexDirection: 'row', alignItems: 'center',
            backgroundColor: '#F8FAFC',
            borderWidth: 1.5, borderColor: '#E2E8F0',
            borderRadius: 24, paddingHorizontal: 16, paddingVertical: 6,
            minHeight: 44, marginRight: 10,
          }}>
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder={t('rentalschatroom_type_message')}
              placeholderTextColor="#94A3B8"
              style={{ flex: 1, fontSize: 14, color: '#1E293B', maxHeight: 100 }}
              multiline
              returnKeyType="default"
              onSubmitEditing={sendMessage}
            />
          </View>
          <TouchableOpacity
            onPress={sendMessage}
            disabled={!inputText.trim() || isSending}
            style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: inputText.trim() ? '#083281' : '#E2E8F0',
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <View style={{ marginLeft: 2 }}>
                <Ionicons name="send" size={18} color={inputText.trim() ? '#FFFFFF' : '#94A3B8'} />
              </View>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
