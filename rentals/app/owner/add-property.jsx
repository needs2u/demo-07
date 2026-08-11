import React from 'react';
import { Redirect } from 'expo-router';

// The owner add property screen has been removed.
// Below is the commented-out code.

/*
import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function AddPropertyScreen() {
  const router = useRouter();
  
  const propertyTypes = [
    { name: 'House', icon: 'home-outline' },
    { name: 'Apartment', icon: 'business-outline' },
    { name: 'PG/Hostel', icon: 'bed-outline' },
    { name: 'Office Space', icon: 'briefcase-outline' },
    { name: 'Shop', icon: 'storefront-outline' },
    { name: 'Warehouse', icon: 'cube-outline' },
    { name: 'Coworking', icon: 'laptop-outline' },
    { name: 'Others', icon: 'options-outline' },
  ];

  const [selectedType, setSelectedType] = useState('Apartment');
  const [title, setTitle] = useState('2 BHK Apartment in Khar West');
  const [location, setLocation] = useState('Khar West, Mumbai');

  const handleNext = () => {
    if (!title.trim() || !location.trim()) {
      Alert.alert('Error', 'Please fill in the title and location.');
      return;
    }

    Alert.alert(
      'Step 1 Completed!',
      'In a production app, this would take you to Step 2 (Pricing & Photos). Since this is a frontend mockup, you can return to the dashboard.',
      [
        {
          text: 'Done',
          onPress: () => router.replace('/owner/dashboard'),
        }
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      // Header
      <View className="flex-row items-center justify-between px-5 py-3 border-b border-gray-100">
        <View className="flex-row items-center">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
          >
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>
          <Text className="text-lg font-bold text-text-primary">Add Property</Text>
        </View>
        <View className="bg-primary-light px-3 py-1.5 rounded-full">
          <Text className="text-primary font-bold text-xs">Step 1/6</Text>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-4">
        // Select Property Type
        <Text className="text-sm font-bold text-text-primary mb-3">Property Type</Text>
        <View className="flex-row flex-wrap justify-between mb-6">
          {propertyTypes.map((type) => {
            const active = selectedType === type.name;
            return (
              <TouchableOpacity
                key={type.name}
                onPress={() => setSelectedType(type.name)}
                activeOpacity={0.7}
                style={{ width: '22%' }}
                className={`py-3.5 rounded-2xl mb-3 border items-center justify-center ${
                  active
                    ? 'bg-primary border-primary'
                    : 'bg-primary-light border-primary-light'
                }`}
              >
                <Ionicons
                  name={type.icon}
                  size={20}
                  color={active ? '#FFFFFF' : '#5B3DF5'}
                />
                <Text
                  numberOfLines={1}
                  className={`text-[9px] font-bold mt-1.5 ${
                    active ? 'text-white' : 'text-text-primary'
                  }`}
                >
                  {type.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        // Inputs
        <View className="mb-8 gap-5">
          // Property Title
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">Property Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. 2 BHK Apartment in Khar West"
              placeholderTextColor="#9CA3AF"
              className="bg-gray-50 rounded-xl px-4 py-3 text-sm text-text-primary border border-gray-100"
            />
          </View>

          // Location
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">Select Location</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={location}
                onChangeText={setLocation}
                placeholder="e.g. Khar West, Mumbai"
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="location-outline" size={18} color="#6B7280" />
            </View>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      // Sticky Bottom Next Button
      <View 
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}
        className="bg-white px-5 pt-3 pb-8 border-t border-gray-100"
      >
        <TouchableOpacity
          onPress={handleNext}
          activeOpacity={0.8}
          className="bg-primary py-4 rounded-xl items-center justify-center"
          style={{ borderRadius: 12 }}
        >
          <Text className="text-white font-bold text-base">Next</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
*/

export default function AddPropertyPlaceholder() {
  return <Redirect href="/home" />;
}
