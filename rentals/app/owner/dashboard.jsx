import React from 'react';
import { Redirect } from 'expo-router';

// The owner dashboard has been removed from the user flow.
// Below is the commented-out code.

/*
import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Badge from '../../components/Badge';

export default function OwnerDashboard() {
  const router = useRouter();

  const stats = [
    { title: 'Total Properties', count: '12', icon: 'business-outline', color: '#5B3DF5' },
    { title: 'Active Listings', count: '8', icon: 'checkmark-circle-outline', color: '#10B981' },
    { title: 'Vacant', count: '4', icon: 'alert-circle-outline', color: '#EF4444' },
    { title: 'Monthly Income', count: '₹1,20,000', icon: 'cash-outline', color: '#F59E0B' },
  ];

  const recentEnquiries = [
    {
      id: '1',
      name: 'Ankit Verma',
      property: '2 BHK Apartment',
      time: 'Today, 11:30 AM',
      status: 'New',
      image: 'https://randomuser.me/api/portraits/men/12.jpg',
    },
    {
      id: '2',
      name: 'Priya Singh',
      property: '3 BHK Apartment',
      time: 'Today, 10:15 AM',
      status: 'Scheduled',
      image: 'https://randomuser.me/api/portraits/women/24.jpg',
    },
    {
      id: '3',
      name: 'Vikram Mehta',
      property: 'Office Space',
      time: 'Yesterday, 05:20 PM',
      status: 'New',
      image: 'https://randomuser.me/api/portraits/men/46.jpg',
    },
  ];

  const handleSwitchUserMode = () => {
    Alert.alert(
      'Switch Mode',
      'Do you want to switch back to User Mode?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Switch', onPress: () => router.replace('/(tabs)') }
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      // Header
      <View className="flex-row items-center justify-between px-5 py-3 border-b border-gray-100">
        <View className="flex-row items-center">
          <TouchableOpacity
            onPress={handleSwitchUserMode}
            className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
          >
            <Ionicons name="swap-horizontal" size={20} color="#5B3DF5" />
          </TouchableOpacity>
          <Text className="text-lg font-bold text-text-primary">Owner Dashboard</Text>
        </View>
        <TouchableOpacity className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center">
          <Ionicons name="notifications-outline" size={20} color="#111827" />
        </TouchableOpacity>
      </View>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-4">
        // Owner Profile Card
        <View className="bg-primary-light rounded-2xl p-4 flex-row items-center mb-6 border border-primary/10">
          <Image
            source={{ uri: 'https://randomuser.me/api/portraits/men/32.jpg' }}
            style={{ width: 56, height: 56, borderRadius: 28 }}
          />
          <View className="flex-1 ml-4">
            <Text className="text-base font-bold text-text-primary">Rahul Property</Text>
            <Text className="text-xs text-text-secondary mt-0.5">Owner / Agent Account</Text>
          </View>
          <TouchableOpacity 
            onPress={handleSwitchUserMode}
            className="bg-primary px-3 py-1.5 rounded-lg"
          >
            <Text className="text-[10px] text-white font-bold">User Mode</Text>
          </TouchableOpacity>
        </View>

        // Stats Grid
        <Text className="text-sm font-bold text-text-primary mb-3">Statistics</Text>
        <View className="flex-row flex-wrap justify-between mb-6">
          {stats.map((stat, idx) => (
            <View
              key={idx}
              style={{ width: '47%' }}
              className="bg-white p-4 rounded-2xl mb-4 border border-gray-100/80"
              styles={{
                shadowColor: '#5B3DF5',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.04,
                shadowRadius: 6,
                elevation: 2,
              }}
            >
              <View className="w-10 h-10 rounded-xl bg-gray-50 items-center justify-center mb-3">
                <Ionicons name={stat.icon} size={20} color={stat.color} />
              </View>
              <Text className="text-xl font-bold text-text-primary">{stat.count}</Text>
              <Text className="text-[10px] font-semibold text-text-secondary mt-1">{stat.title}</Text>
            </View>
          ))}
        </View>

        // Recent Enquiries
        <View className="flex-row justify-between items-center mb-3">
          <Text className="text-sm font-bold text-text-primary">Recent Enquiries</Text>
          <TouchableOpacity>
            <Text className="text-xs text-primary font-bold">View All</Text>
          </TouchableOpacity>
        </View>

        <View className="mb-24 gap-3">
          {recentEnquiries.map((enq) => (
            <TouchableOpacity
              key={enq.id}
              activeOpacity={0.8}
              onPress={() => router.push(`/property/apply?id=1`)}
              className="bg-white p-3.5 rounded-2xl border border-gray-100 flex-row items-center"
            >
              <Image
                source={{ uri: enq.image }}
                style={{ width: 44, height: 44, borderRadius: 22 }}
              />
              <View className="flex-1 ml-3.5">
                <Text className="text-sm font-bold text-text-primary">{enq.name}</Text>
                <Text className="text-xs text-text-secondary mt-0.5">{enq.property}</Text>
                <Text className="text-[10px] text-text-secondary mt-1">{enq.time}</Text>
              </View>
              <Badge
                label={enq.status}
                variant={enq.status === 'New' ? 'primary' : 'success'}
                small
              />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      // Owner Bottom Navigation Bar
      <View 
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}
        className="bg-white py-3 border-t border-gray-100 flex-row justify-around items-center"
      >
        <TouchableOpacity className="items-center">
          <Ionicons name="grid" size={20} color="#5B3DF5" />
          <Text className="text-[9px] font-bold text-primary mt-1">Dashboard</Text>
        </TouchableOpacity>

        <TouchableOpacity className="items-center" onPress={() => Alert.alert('My Listings', 'Opening list of your properties...')}>
          <Ionicons name="business-outline" size={20} color="#9CA3AF" />
          <Text className="text-[9px] font-semibold text-text-secondary mt-1">Properties</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => router.push('/owner/add-property')}
          className="w-12 h-12 bg-primary rounded-full items-center justify-center -mt-6 shadow-lg shadow-primary/30"
          style={{ elevation: 5 }}
        >
          <Ionicons name="add" size={26} color="#FFFFFF" />
        </TouchableOpacity>

        <TouchableOpacity className="items-center" onPress={() => Alert.alert('Enquiries', 'Opening all enquiries...')}>
          <Ionicons name="chatbubbles-outline" size={20} color="#9CA3AF" />
          <Text className="text-[9px] font-semibold text-text-secondary mt-1">Enquiries</Text>
        </TouchableOpacity>

        <TouchableOpacity className="items-center" onPress={handleSwitchUserMode}>
          <Ionicons name="person-outline" size={20} color="#9CA3AF" />
          <Text className="text-[9px] font-semibold text-text-secondary mt-1">User Mode</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
*/

export default function OwnerDashboardPlaceholder() {
  return <Redirect href="/home" />;
}
