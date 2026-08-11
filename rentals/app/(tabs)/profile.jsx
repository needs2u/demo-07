import React from 'react';
import { View, Text, Image, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

export default function ProfileScreen() {
  const router = useRouter();

  const menuItems = [
    { icon: 'person-outline', label: 'Edit Profile', color: '#5B3DF5' },
    /*
    { icon: 'business-outline', label: 'Owner Dashboard', color: '#5B3DF5', route: '/owner/dashboard' },
    { icon: 'shield-checkmark-outline', label: 'Admin Dashboard', color: '#8B5CF6', route: '/admin/dashboard' },
    */
    { icon: 'card-outline', label: 'Payments', color: '#10B981' },
    { icon: 'notifications-outline', label: 'Notifications', color: '#F59E0B' },
    { icon: 'log-out-outline', label: 'Logout', color: '#EF4444', route: '/' },
  ];

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Profile Header */}
        <View className="items-center pt-5 pb-6 px-5">
          <View className="relative">
            <Image
              source={{ uri: 'https://randomuser.me/api/portraits/men/85.jpg' }}
              className="w-24 h-24 rounded-full"
            />
            <TouchableOpacity className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-primary items-center justify-center border-2 border-white">
              <Ionicons name="camera" size={14} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <Text className="text-xl font-bold text-text-primary mt-3">John Doe</Text>
          <Text className="text-sm text-text-secondary mt-0.5">john.doe@email.com</Text>
          <Text className="text-sm text-text-secondary">+91 98765 43210</Text>
        </View>

        {/* Post Property Button */}
        <TouchableOpacity
          onPress={() => router.push('/post')}
          className="mx-5 mb-6 bg-primary rounded-2xl py-4 flex-row items-center justify-center"
          activeOpacity={0.8}
        >
          <Ionicons name="add-circle" size={22} color="#FFFFFF" />
          <Text className="text-white font-bold text-base ml-2">Post Your Property</Text>
        </TouchableOpacity>

        {/* Menu Items */}
        <View className="px-5">
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              className="flex-row items-center py-4 border-b border-gray-50"
              activeOpacity={0.7}
              onPress={() => {
                if (item.route) {
                  if (item.label === 'Logout') {
                    Alert.alert('Logout', 'Are you sure you want to log out?', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Logout', onPress: () => router.replace(item.route) }
                    ]);
                  } else {
                    router.push(item.route);
                  }
                } else {
                  Alert.alert(item.label, `${item.label} feature is a mock mockup!`);
                }
              }}
            >
              <View className="w-10 h-10 rounded-xl items-center justify-center" style={{ backgroundColor: `${item.color}15` }}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>
              <Text className={`flex-1 ml-3 text-base font-medium ${item.label === 'Logout' ? 'text-danger' : 'text-text-primary'}`}>
                {item.label}
              </Text>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          ))}
        </View>

        <View className="items-center py-8">
          <Text className="text-xs text-text-secondary">Version 1.0.0</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
