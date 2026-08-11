import React from 'react';
import { Redirect } from 'expo-router';

// The admin dashboard has been removed from the user flow.
// Below is the commented-out code.

/*
import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function AdminDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('home');

  const sidebarItems = [
    { id: 'home', icon: 'grid-outline', label: 'Home' },
    { id: 'users', icon: 'people-outline', label: 'Users' },
    { id: 'owners', icon: 'business-outline', label: 'Owners' },
    { id: 'properties', icon: 'home-outline', label: 'Properties' },
    { id: 'verify', icon: 'shield-checkmark-outline', label: 'Verify' },
    { id: 'settings', icon: 'settings-outline', label: 'Settings' },
    { id: 'logout', icon: 'log-out-outline', label: 'Exit' },
  ];

  const stats = [
    { title: 'Users', count: '2,568', color: '#5B3DF5', bg: '#F3F0FF' },
    { title: 'Owners', count: '1,256', color: '#10B981', bg: '#D1FAE5' },
    { title: 'Agents', count: '532', color: '#8B5CF6', bg: '#F3E8FF' },
    { title: 'Properties', count: '3,842', color: '#3B82F6', bg: '#DBEAFE' },
    { title: 'Active Listings', count: '2,245', color: '#F59E0B', bg: '#FEF3C7' },
    { title: 'Total Visits', count: '1,856', color: '#EC4899', bg: '#FCE7F3' },
  ];

  const activities = [
    { id: '1', title: 'Ramesh Patel', action: 'added a new property', time: '10:30 AM', color: '#5B3DF5' },
    { id: '2', title: 'Seema Property', action: 'verified by admin', time: '09:45 AM', color: '#10B981' },
    { id: '3', title: 'Complaint #1245', action: 'reported listing error', time: '08:20 AM', color: '#EF4444' },
  ];

  const handleSidebarClick = (id) => {
    if (id === 'logout') {
      Alert.alert('Exit Admin Mode', 'Switch back to user dashboard?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Switch', onPress: () => router.replace('/(tabs)') }
      ]);
    } else if (id === 'verify') {
      router.push('/admin/verification');
    } else {
      setActiveTab(id);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <View className="flex-row flex-1">
        // Left Sidebar Navigation
        <View className="w-16 bg-text-primary justify-between py-6 items-center">
          <View className="items-center gap-6">
            <View className="w-10 h-10 rounded-xl bg-primary items-center justify-center mb-4">
              <Ionicons name="shield" size={20} color="#FFFFFF" />
            </View>
            {sidebarItems.slice(0, 6).map((item) => {
              const active = activeTab === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => handleSidebarClick(item.id)}
                  className={`w-10 h-10 rounded-xl items-center justify-center ${
                    active ? 'bg-primary' : 'bg-transparent'
                  }`}
                >
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color={active ? '#FFFFFF' : '#9CA3AF'}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            onPress={() => handleSidebarClick('logout')}
            className="w-10 h-10 rounded-xl items-center justify-center bg-danger/10"
          >
            <Ionicons name="log-out-outline" size={20} color="#EF4444" />
          </TouchableOpacity>
        </View>

        // Main Content Area
        <View className="flex-1 bg-gray-50/50">
          // Header
          <View className="flex-row items-center justify-between px-5 py-4 border-b border-gray-100 bg-white">
            <View>
              <Text className="text-lg font-bold text-text-primary">Admin Dashboard</Text>
              <Text className="text-xs text-text-secondary mt-0.5">Welcome back, Admin</Text>
            </View>
            <View className="bg-gray-100 px-3 py-1.5 rounded-lg flex-row items-center">
              <Ionicons name="calendar-outline" size={14} color="#6B7280" />
              <Text className="text-[10px] font-bold text-text-secondary ml-1.5">10 May - 16 May</Text>
            </View>
          </View>

          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-4">
            // Stats Cards Grid (3x2 layout)
            <Text className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-3">Overall Performance</Text>
            <View className="flex-row flex-wrap justify-between mb-4">
              {stats.map((stat, idx) => (
                <View
                  key={idx}
                  style={{ width: '48%' }}
                  className="bg-white p-4 rounded-xl mb-4 border border-gray-100/50 flex-row items-center"
                >
                  <View 
                    className="w-9 h-9 rounded-lg items-center justify-center mr-3"
                    style={{ backgroundColor: stat.bg }}
                  >
                    <View className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: stat.color }} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-xs text-text-secondary font-medium">{stat.title}</Text>
                    <Text className="text-base font-bold text-text-primary mt-0.5">{stat.count}</Text>
                  </View>
                </View>
              ))}
            </View>

            // Recent Activities List
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-xs font-bold text-text-secondary uppercase tracking-wider">Recent Activities</Text>
              <TouchableOpacity onPress={() => router.push('/admin/verification')}>
                <Text className="text-xs text-primary font-bold">Verify Queue</Text>
              </TouchableOpacity>
            </View>

            <View className="bg-white rounded-xl border border-gray-100/50 p-4 mb-10 gap-3">
              {activities.map((act) => (
                <TouchableOpacity
                  key={act.id}
                  onPress={() => router.push('/admin/verification')}
                  className="flex-row items-start py-2.5 border-b border-gray-50/50 last:border-b-0"
                >
                  <View 
                    className="w-8 h-8 rounded-full items-center justify-center mr-3"
                    style={{ backgroundColor: `${act.color}15` }}
                  >
                    <Ionicons name="notifications-outline" size={14} color={act.color} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-xs text-text-primary font-semibold">
                      {act.title} <Text className="font-normal text-text-secondary">{act.action}</Text>
                    </Text>
                    <Text className="text-[10px] text-text-secondary mt-1">{act.time}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={14} color="#9CA3AF" className="self-center" />
                </TouchableOpacity>
              ))}
            </View>
            
            // View All Activities Button
            <TouchableOpacity 
              onPress={() => Alert.alert('Activities Log', 'Showing full audit history...')}
              className="bg-primary/10 rounded-xl py-3 items-center justify-center mb-10 border border-primary/10"
              style={{ borderRadius: 12 }}
            >
              <Text className="text-primary font-bold text-xs">View All Activities</Text>
            </TouchableOpacity>

            <View style={{ height: 60 }} />
          </ScrollView>
        </View>
      </View>
    </SafeAreaView>
  );
}
*/

export default function AdminDashboardPlaceholder() {
  return <Redirect href="/home" />;
}
