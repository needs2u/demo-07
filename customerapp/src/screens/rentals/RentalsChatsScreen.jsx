import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Image, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import apiClient from '../../api/client';
import { useStore } from '../../store/useStore';

export default function ChatsScreen({ navigation }) {
  const { user } = useStore();
  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchChats = async () => {
      try {
        const response = await apiClient.get(`/chat/property/user/${user.id}`);
        setChats(response.data);
      } catch (error) {
        console.error('Error fetching chats:', error);
      } finally {
        setLoading(false);
      }
    };
    if (user?.id) fetchChats();
  }, [user]);

  const renderChatItem = ({ item }) => {
    const isOwner = item.ownerId === user?.id;
    const otherUser = isOwner ? item.enquirer : item.owner;
    const lastMessage = item.messages?.[0];

    return (
      <TouchableOpacity 
        onPress={() => navigation.navigate('RentalsChatRoom', { chatId: item.id, property: item.property, otherUser })}
        className="flex-row items-center px-5 py-3.5 border-b border-gray-50"
      >
        <Image
          source={{ uri: item.property?.images?.[0] || 'https://via.placeholder.com/150' }}
          className="w-14 h-14 rounded-xl bg-gray-100"
        />
        <View className="flex-1 ml-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-base font-bold text-text-primary" numberOfLines={1}>
              {item.property?.title}
            </Text>
            <Text className="text-xs text-text-secondary">
              {lastMessage ? new Date(lastMessage.createdAt).toLocaleDateString() : ''}
            </Text>
          </View>
          <Text className="text-xs text-primary font-medium mt-0.5">
            {isOwner ? `Inquiry from ${otherUser?.name}` : `Owner: ${otherUser?.name}`}
          </Text>
          <View className="flex-row items-center justify-between mt-1">
            <Text className="text-sm text-text-secondary flex-1 mr-2" numberOfLines={1}>
              {lastMessage ? lastMessage.text : 'Start a conversation'}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };
  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <View className="px-5 py-3 border-b border-gray-100">
        <Text className="text-2xl font-bold text-text-primary">Property Chats</Text>
        <Text className="text-sm text-text-secondary mt-1">
          {chats.length} conversations
        </Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#083281" />
        </View>
      ) : chats.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <LucideIcon name="MessagesSquare" size={64} color="#CBD5E1" />
          <Text className="text-text-secondary mt-4">No active inquiries</Text>
        </View>
      ) : (
        <FlatList
          data={chats}
          showsVerticalScrollIndicator={false}
          keyExtractor={(item) => item.id}
          renderItem={renderChatItem}
        />
      )}
    </SafeAreaView>
  );
}
