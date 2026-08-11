import React from 'react';
import { Redirect } from 'expo-router';

// The admin verification screen has been removed.
// Below is the commented-out code.

/*
import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Badge from '../../components/Badge';

export default function PropertyVerificationScreen() {
  const router = useRouter();

  const documents = [
    { name: 'Aadhaar Card', status: 'Verified', icon: 'card-outline' },
    { name: 'PAN Card', status: 'Verified', icon: 'document-text-outline' },
    { name: 'Property Document', status: 'Verified', icon: 'home-outline' },
    { name: 'Photos', status: 'Verified', icon: 'images-outline' },
  ];

  const handleApprove = () => {
    Alert.alert('Success', 'Property has been approved and listed!', [
      { text: 'OK', onPress: () => router.replace('/admin/dashboard') }
    ]);
  };

  const handleReject = () => {
    Alert.alert('Property Rejected', 'Please select verification rejection reason:', [
      { text: 'Invalid Documents', onPress: () => router.replace('/admin/dashboard') },
      { text: 'Blurry Photos', onPress: () => router.replace('/admin/dashboard') },
      { text: 'Cancel', style: 'cancel' }
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      // Header
      <View className="flex-row items-center px-5 py-3 border-b border-gray-100">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
        >
          <Ionicons name="arrow-back" size={20} color="#111827" />
        </TouchableOpacity>
        <Text className="text-lg font-bold text-text-primary">Property Verification</Text>
      </View>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-4">
        // Pending Property Card
        <Text className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-3">Pending Property</Text>
        <View className="bg-gray-50 rounded-2xl p-3 flex-row mb-6 border border-gray-100">
          <Image
            source={{ uri: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800' }}
            style={{ width: 80, height: 80, borderRadius: 12 }}
            resizeMode="cover"
          />
          <View className="flex-1 ml-3.5 justify-center">
            <Text className="text-sm font-bold text-text-primary" numberOfLines={1}>
              2 BHK Apartment in Khar West
            </Text>
            <View className="flex-row items-center mt-1">
              <Ionicons name="location-outline" size={12} color="#6B7280" />
              <Text className="text-xs text-text-secondary ml-1" numberOfLines={1}>
                Khar West, Mumbai
              </Text>
            </View>
            <Text className="text-sm font-bold text-primary mt-1.5">
              ₹25,000/month
            </Text>
          </View>
        </View>

        // Owner Information
        <Text className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-3">Owner Information</Text>
        <View className="bg-gray-50 rounded-2xl p-4 mb-6 border border-gray-100/50">
          <View className="flex-row justify-between mb-3">
            <Text className="text-xs text-text-secondary">Submitted By</Text>
            <Text className="text-xs font-bold text-text-primary">Rahul Sharma (Owner)</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-xs text-text-secondary">Submission Date</Text>
            <Text className="text-xs font-bold text-text-primary">15 May 2024, 10:30 AM</Text>
          </View>
        </View>

        // Documents Verification List
        <Text className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-3">Required Documents</Text>
        <View className="bg-white rounded-xl border border-gray-100 p-4 mb-24 gap-3">
          {documents.map((doc, idx) => (
            <View
              key={idx}
              className={`flex-row items-center justify-between py-2.5 ${
                idx !== documents.length - 1 ? 'border-b border-gray-50/50' : ''
              }`}
            >
              <View className="flex-row items-center">
                <View className="w-8 h-8 rounded-lg bg-primary/10 items-center justify-center mr-3">
                  <Ionicons name={doc.icon} size={16} color="#5B3DF5" />
                </View>
                <Text className="text-xs font-semibold text-text-primary">{doc.name}</Text>
              </View>
              <View className="flex-row items-center">
                <Ionicons name="checkmark-circle" size={16} color="#22C55E" />
                <Text className="text-[10px] font-bold text-success ml-1.5">{doc.status}</Text>
              </View>
            </View>
          ))}
        </View>
        
        <View style={{ height: 60 }} />
      </ScrollView>

      // Sticky Bottom Actions
      <View 
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}
        className="bg-white px-5 pt-3 pb-8 border-t border-gray-100 flex-row gap-3"
      >
        <TouchableOpacity
          onPress={handleReject}
          activeOpacity={0.8}
          className="flex-1 py-4 border border-danger rounded-xl items-center justify-center"
          style={{ borderRadius: 12 }}
        >
          <Text className="text-danger font-bold text-base">Reject</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleApprove}
          activeOpacity={0.8}
          className="flex-1 bg-success py-4 rounded-xl items-center justify-center"
          style={{ borderRadius: 12, backgroundColor: '#22C55E' }}
        >
          <Text className="text-white font-bold text-base">Approve</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
*/

export default function PropertyVerificationPlaceholder() {
  return <Redirect href="/home" />;
}
