import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../../store/useStore';
import { getPropertyImage } from './utils/imageUtils';

export default function ApplyInterestScreen({ navigation, route }) {
  const { id } = route.params || {};

  const { properties } = useStore();
  const property = properties.find((p) => p.id === id || p._id === id) || properties[0];

  const [moveInDate, setMoveInDate] = useState(
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
  );
  const [tenancyType, setTenancyType] = useState('Family');
  const [membersCount, setMembersCount] = useState('3 Members');
  const [profession, setProfession] = useState('Private Job');
  const [incomeRange, setIncomeRange] = useState('₹1,00,000+');
  const [message, setMessage] = useState('I am interested in this property. Please contact me.');

  const handleSubmitInterest = () => {
    Alert.alert(
      'Interest Submitted!',
      `Your application for ${property.title} has been sent to the owner, ${property.owner.name}.`,
      [
        {
          text: 'Go to Home',
          onPress: () => navigation.navigate('RentalsHome'),
        }
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      {/* Header */}
      <View className="flex-row items-center px-5 py-3 border-b border-gray-100">
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
        >
          <Ionicons name="arrow-back" size={20} color="#111827" />
        </TouchableOpacity>
        <Text className="text-lg font-bold text-text-primary">Application / Interest</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-4">
        {/* Property Summary Card */}
        <View className="bg-gray-50 rounded-2xl p-3 flex-row mb-6 border border-gray-100">
          <Image
            source={{ uri: getPropertyImage(property) }}
            style={{ width: 80, height: 80, borderRadius: 12 }}
            contentFit="cover"
          />
          <View className="flex-1 ml-3.5 justify-center">
            <Text className="text-sm font-bold text-text-primary" numberOfLines={1}>
              {property.title}
            </Text>
            <View className="flex-row items-center mt-1">
              <Ionicons name="location-outline" size={12} color="#6B7280" />
              <Text className="text-xs text-text-secondary ml-1" numberOfLines={1}>
                {property.location}
              </Text>
            </View>
            <Text className="text-sm font-bold text-primary mt-1.5">
              ₹{property.price.toLocaleString()}
              <Text className="text-[10px] font-normal text-text-secondary">/month</Text>
            </Text>
          </View>
        </View>

        {/* Form Fields */}
        <View className="mb-8 gap-5">
          {/* Move In Date */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">Move In Date</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={moveInDate}
                onChangeText={setMoveInDate}
                placeholder="Select date"
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="calendar-outline" size={18} color="#6B7280" />
            </View>
          </View>

          {/* Tenancy Type */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">You Are</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={tenancyType}
                onChangeText={setTenancyType}
                placeholder="Family / Bachelor"
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="chevron-down" size={18} color="#6B7280" />
            </View>
          </View>

          {/* Number of Members */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">Number of Members</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={membersCount}
                onChangeText={setMembersCount}
                placeholder="Number of members"
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="people-outline" size={18} color="#6B7280" />
            </View>
          </View>

          {/* Profession */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">Profession</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={profession}
                onChangeText={setProfession}
                placeholder="Profession"
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="briefcase-outline" size={18} color="#6B7280" />
            </View>
          </View>

          {/* Monthly Income */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">Monthly Income</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={incomeRange}
                onChangeText={setIncomeRange}
                placeholder="Income range"
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="card-outline" size={18} color="#6B7280" />
            </View>
          </View>

          {/* Message to Owner */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">Message to Owner (Optional)</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Write a message..."
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={4}
              className="bg-gray-50 rounded-xl px-4 py-3 text-sm text-text-primary border border-gray-100"
              style={{ minHeight: 90, textAlignVertical: 'top' }}
            />
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Submit Button */}
      <View 
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}
        className="bg-white px-5 pt-3 pb-8 border-t border-gray-100"
      >
        <TouchableOpacity
          onPress={handleSubmitInterest}
          activeOpacity={0.8}
          className="bg-primary py-4 rounded-xl items-center justify-center"
          style={{ borderRadius: 12 }}
        >
          <Text className="text-white font-bold text-base">Submit Interest</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
