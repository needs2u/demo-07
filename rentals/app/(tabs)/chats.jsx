import React from 'react';
import { View, Text, FlatList, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const chatData = [
  {
    id: '1',
    name: 'Rajesh Kumar',
    message: 'Is the property still available?',
    time: '2m ago',
    image: 'https://randomuser.me/api/portraits/men/32.jpg',
    unread: 2,
  },
  {
    id: '2',
    name: 'Priya Sharma',
    message: 'Yes, you can visit tomorrow.',
    time: '1h ago',
    image: 'https://randomuser.me/api/portraits/women/44.jpg',
    unread: 0,
  },
  {
    id: '3',
    name: 'Deepak Reddy',
    message: 'I have sent the documents.',
    time: '3h ago',
    image: 'https://randomuser.me/api/portraits/men/45.jpg',
    unread: 1,
  },
];

export default function ChatsScreen() {
  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <View className="px-5 py-3">
        <Text className="text-2xl font-bold text-text-primary">Chats</Text>
        <Text className="text-sm text-text-secondary mt-1">
          {chatData.length} conversations
        </Text>
      </View>

      <FlatList
        data={chatData}
        showsVerticalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View className="flex-row items-center px-5 py-3.5 border-b border-gray-50">
            <Image
              source={{ uri: item.image }}
              className="w-14 h-14 rounded-full"
            />
            <View className="flex-1 ml-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-base font-bold text-text-primary">{item.name}</Text>
                <Text className="text-xs text-text-secondary">{item.time}</Text>
              </View>
              <View className="flex-row items-center justify-between mt-1">
                <Text className="text-sm text-text-secondary flex-1 mr-2" numberOfLines={1}>
                  {item.message}
                </Text>
                {item.unread > 0 && (
                  <View className="w-5 h-5 rounded-full bg-primary items-center justify-center">
                    <Text className="text-[10px] text-white font-bold">{item.unread}</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}
