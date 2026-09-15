import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { io, Socket } from 'socket.io-client';
import { api as apiClient, SOCKET_URL } from '../lib/api';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../lib/useResponsive';

type Props = {
  navigation: any;
};

type Message = {
  id: string;
  text: string;
  isUser: boolean;
  createdAt?: string | Date;
  timestamp?: Date;
};

export const SupportChatScreen: React.FC<Props> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
    }))
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const flatListRef = useRef<FlatList>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!worker) return;

    apiClient.get(`/api/chat/history/${(worker as any).id || (worker as any)._id}?type=worker`).then((res: any) => {
      setMessages(res.data);
      setIsLoading(false);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 300);
    }).catch((err: any) => {
      console.error(err);
      setIsLoading(false);
    });

    socketRef.current = io(SOCKET_URL, { transports: ['polling', 'websocket'] });
    socketRef.current.emit('join_support_room', { workerId: (worker as any).id || (worker as any)._id });

    socketRef.current.on('receive_support_message', (newMessage: Message) => {
      setMessages(prev => [...prev, newMessage]);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, [worker]);

  const sendMessage = () => {
    if (!inputText.trim() || !worker) return;
    
    const text = inputText.trim();
    setInputText('');
    
    socketRef.current?.emit('send_support_message', {
      workerId: (worker as any).id || (worker as any)._id,
      text: text,
      isUser: true,
    });
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isMe = item.isUser;
    
    let timeString = '';
    if (item.createdAt) {
      timeString = new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (item.timestamp) {
      timeString = item.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    return (
      <View style={[styles.msgRow, isMe ? styles.msgRowMe : styles.msgRowOther]}>
        {!isMe && (
          <View style={styles.avatarCircle}>
            <LucideIcon name="MessageSquare" size={14} color="#083281" />
          </View>
        )}
        <View 
          style={[
            styles.bubble,
            isMe ? styles.bubbleMe : styles.bubbleOther
          ]}
        >
          <Text style={isMe ? styles.bubbleTextMe : styles.bubbleTextOther}>
            {item.text}
          </Text>
          <Text style={isMe ? styles.timeTextMe : styles.timeTextOther}>
            {timeString}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={[styles.header, centerOnTablet]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <LucideIcon name="ArrowLeft" size={24} color="#1e293b" />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <View style={styles.avatarWrap}>
            <View style={styles.headerIconBg}>
              <LucideIcon name="Headphones" size={20} color="#FFFFFF" />
            </View>
            <View style={styles.onlineBadge} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Live Support</Text>
            <Text style={styles.headerSub}>Typically replies in 2 mins</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {isLoading ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color="#083281" />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item, index) => item.id || `local-${index}`}
            renderItem={renderMessage}
            contentContainerStyle={{ padding: 20, paddingBottom: 10 }}
            style={centerOnTablet}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>Send a message to start the chat.</Text>
              </View>
            }
          />
        )}

        {/* Input Area */}
        <View style={[styles.inputArea, centerOnTablet]}>
          <TouchableOpacity style={{ padding: 6, marginRight: 4 }}>
            <LucideIcon name="Paperclip" size={20} color="#94a3b8" />
          </TouchableOpacity>
          <View style={styles.inputCard}>
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder="Type your message..."
              placeholderTextColor="#94a3b8"
              style={styles.textInput}
              multiline
            />
          </View>
          <TouchableOpacity 
            onPress={sendMessage}
            disabled={!inputText.trim()}
            style={[
              styles.sendBtn,
              { backgroundColor: inputText.trim() ? '#083281' : '#CBD5E1' }
            ]}
          >
            <LucideIcon name="Send" size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF'
  },
  backBtn: {
    marginRight: 12,
    padding: 4
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center'
  },
  avatarWrap: {
    position: 'relative',
    marginRight: 12
  },
  headerIconBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#083281',
    justifyContent: 'center',
    alignItems: 'center'
  },
  onlineBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#2CA01C',
    borderWidth: 2,
    borderColor: '#FFFFFF'
  },
  headerTitle: {
    color: '#1E293B',
    fontWeight: '800',
    fontSize: 16
  },
  headerSub: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase'
  },
  msgRow: {
    flexDirection: 'row',
    marginBottom: 14
  },
  msgRowMe: {
    justifyContent: 'flex-end'
  },
  msgRowOther: {
    justifyContent: 'flex-start'
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginTop: 'auto'
  },
  bubble: {
    maxWidth: '75%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18
  },
  bubbleMe: {
    backgroundColor: '#083281',
    borderBottomRightRadius: 4
  },
  bubbleOther: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderBottomLeftRadius: 4
  },
  bubbleTextMe: {
    fontSize: 14,
    color: '#FFFFFF'
  },
  bubbleTextOther: {
    fontSize: 14,
    color: '#334155'
  },
  timeTextMe: {
    fontSize: 10,
    marginTop: 4,
    textAlign: 'right',
    color: 'rgba(255, 255, 255, 0.7)'
  },
  timeTextOther: {
    fontSize: 10,
    marginTop: 4,
    textAlign: 'right',
    color: '#94A3B8'
  },
  loaderWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  emptyWrap: {
    alignItems: 'center',
    marginTop: 40
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '500'
  },
  inputArea: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center'
  },
  inputCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 2
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#334155',
    maxHeight: 80
  },
  sendBtn: {
    marginLeft: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center'
  }
});

export default SupportChatScreen;
