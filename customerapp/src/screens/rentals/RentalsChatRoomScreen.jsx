import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { io } from 'socket.io-client';
import apiClient, { SOCKET_URL } from '../../api/client';
import { useStore } from '../../store/useStore';

export default function RentalsChatRoomScreen({ navigation, route }) {
  const { chatId, property, otherUser } = route.params || {};
  const { user } = useStore();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const flatListRef = useRef(null);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!user || !chatId) return;

    // Load History
    apiClient.get(`/chat/property/messages/${chatId}`).then((res) => {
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
    socketRef.current = io(SOCKET_URL);
    socketRef.current.emit('join_property_chat', chatId);

    socketRef.current.on('receive_property_message', (newMessage) => {
      setMessages(prev => [...prev, newMessage]);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, [user, chatId]);

  const sendMessage = () => {
    if (!inputText.trim() || !user) return;
    
    const text = inputText.trim();
    setInputText('');
    
    socketRef.current?.emit('send_property_message', {
      chatId,
      senderId: user.id,
      text: text,
    });
  };

  const renderMessage = ({ item }) => {
    const isMe = item.senderId === user.id;
    
    let timeString = '';
    if (item.createdAt) {
      timeString = new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    return (
      <View className={`flex-row mb-4 ${isMe ? 'justify-end' : 'justify-start'}`}>
        {!isMe && (
          <View className="bg-primary-50 w-8 h-8 rounded-full items-center justify-center mr-2 mt-auto">
            <Text className="text-xs font-bold text-primary">{otherUser?.name?.charAt(0) || 'U'}</Text>
          </View>
        )}
        <View 
          className={`max-w-[75%] px-4 py-3 rounded-2xl shadow-sm ${
            isMe ? 'bg-primary rounded-br-sm' : 'bg-white border border-gray-100 rounded-bl-sm'
          }`}
        >
          <Text className={`text-sm ${isMe ? 'text-white' : 'text-gray-800'}`}>
            {item.text}
          </Text>
          <Text className={`text-[10px] mt-1 text-right ${isMe ? 'text-white/70' : 'text-gray-400'}`}>
            {timeString}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="flex-row items-center px-5 py-4 border-b border-gray-100 shadow-sm z-10 bg-white">
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4 p-2 -ml-2 rounded-full active:bg-gray-50">
          <LucideIcon name="ArrowLeft" size={24} color="#1e293b" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-gray-800 font-bold text-base" numberOfLines={1}>{otherUser?.name || 'Loading...'}</Text>
          <Text className="text-primary text-xs font-medium" numberOfLines={1}>{property?.title || 'Property Inquiry'}</Text>
        </View>
      </View>

      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#083281" />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item, index) => item.id || `local-${index}`}
            renderItem={renderMessage}
            contentContainerStyle={{ padding: 20, paddingBottom: 10 }}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View className="items-center mt-10">
                <Text className="text-gray-400 text-sm font-medium">Send a message to start inquiring about this property.</Text>
              </View>
            }
          />
        )}

        {/* Input Area */}
        <View className="bg-white px-5 py-3 border-t border-gray-100 flex-row items-center">
          <View className="flex-1 bg-gray-50 border border-gray-200 rounded-full px-4 py-1.5 flex-row items-center">
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder="Type your message..."
              placeholderTextColor="#9ca3af"
              className="flex-1 text-gray-800 text-sm h-10"
              multiline
            />
          </View>
          <TouchableOpacity 
            onPress={sendMessage}
            disabled={!inputText.trim()}
            className={`ml-3 w-10 h-10 items-center justify-center rounded-full shadow-sm ${inputText.trim() ? 'bg-primary' : 'bg-gray-200'}`}
          >
            <LucideIcon name="Send" size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
