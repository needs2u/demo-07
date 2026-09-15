import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { io, Socket } from 'socket.io-client';
import apiClient, { SOCKET_URL } from '../api/client';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useResponsive } from '../lib/useResponsive';

type Message = {
  id: string;
  text: string;
  isUser: boolean;
  createdAt?: string | Date;
  timestamp?: Date; // Local fallback
};

export const LiveChatScreen: React.FC<RootStackScreenProps<'LiveChat'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const { user } = useStore(
    useShallow((state) => ({ user: state.user }))
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const flatListRef = useRef<FlatList>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!user) return;

    // Load History
    apiClient.get(`/chat/history/${user.id}`).then((res) => {
      setMessages(res.data);
      setIsLoading(false);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 300);
    }).catch(err => {
      console.error(err);
      setIsLoading(false);
    });

    // Initialize Socket
    socketRef.current = io(SOCKET_URL, { transports: ['polling', 'websocket'] });
    socketRef.current.emit('join_support_room', { userId: user.id });

    socketRef.current.on('receive_support_message', (newMessage: Message) => {
      setMessages(prev => [...prev, newMessage]);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, [user]);

  const sendMessage = () => {
    if (!inputText.trim() || !user) return;
    
    // We emit without adding locally immediately since the server broadcasts it back
    // Or we could do optimistic UI updates. Let's just emit for simplicity.
    const text = inputText.trim();
    setInputText('');
    
    socketRef.current?.emit('send_support_message', {
      userId: user.id,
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
      <View className={`flex-row mb-4 ${isMe ? 'justify-end' : 'justify-start'}`}>
        {!isMe && (
          <View className="bg-primary-50 w-8 h-8 rounded-full items-center justify-center mr-2 mt-auto">
            <LucideIcon name="MessageSquare" size={14} color="#063970" />
          </View>
        )}
        <View 
          className={`max-w-[75%] px-4 py-3 rounded-2xl shadow-sm ${
            isMe ? 'bg-primary-brand rounded-br-sm' : 'bg-white border border-slate-100 rounded-bl-sm'
          }`}
        >
          <Text className={`text-sm ${isMe ? 'text-white' : 'text-slate-700'}`}>
            {item.text}
          </Text>
          <Text className={`text-[10px] mt-1 text-right ${isMe ? 'text-white/70' : 'text-slate-400'}`}>
            {timeString}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="flex-row items-center px-5 py-4 border-b border-slate-100 shadow-sm z-10 bg-white" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4 p-2 -ml-2 rounded-full active:bg-slate-50">
          <LucideIcon name="ArrowLeft" size={24} color="#1e293b" />
        </TouchableOpacity>
        <View className="flex-1 flex-row items-center">
          <View className="relative mr-3">
            <View className="bg-[#083281] w-10 h-10 rounded-full items-center justify-center">
              <LucideIcon name="Headphones" size={20} color="#ffffff" />
            </View>
            <View className="absolute bottom-0 right-0 w-3 h-3 bg-[#2CA01C] border-2 border-white rounded-full" />
          </View>
          <View>
            <Text className="text-slate-800 font-extrabold text-base">Live Support</Text>
            <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Typically replies in 2 mins</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#063970" />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item, index) => item.id || `local-${index}`}
            renderItem={renderMessage}
            contentContainerStyle={{ padding: 20, paddingBottom: 10 }}
            style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View className="items-center mt-10">
                <Text className="text-slate-400 text-sm font-medium">Send a message to start the chat.</Text>
              </View>
            }
          />
        )}

        {/* Input Area */}
        <View className="bg-white px-5 py-3 border-t border-slate-100 flex-row items-center shadow-lg" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
          <View className="flex-1 bg-slate-50 border border-slate-200 rounded-full px-4 py-1.5 flex-row items-center">
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder="Type your message..."
              placeholderTextColor="#94a3b8"
              className="flex-1 text-slate-700 text-sm h-10"
              multiline
            />
          </View>
          <TouchableOpacity 
            onPress={sendMessage}
            disabled={!inputText.trim()}
            className={`ml-3 p-3 rounded-full shadow-sm ${inputText.trim() ? 'bg-primary-brand' : 'bg-slate-200'}`}
          >
            <LucideIcon name="Send" size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default LiveChatScreen;
