import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useResponsive } from '../lib/useResponsive';

export const CallSupportScreen: React.FC<RootStackScreenProps<'CallSupport'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const SUPPORT_NUMBER = '+918074471028';

  const handleCall = () => {
    const url = `tel:${SUPPORT_NUMBER}`;
    Linking.canOpenURL(url)
      .then((supported) => {
        if (!supported) {
          Alert.alert('Error', 'Your device does not support calling from this app.');
        } else {
          return Linking.openURL(url);
        }
      })
      .catch((err) => console.error('An error occurred', err));
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="flex-row items-center px-5 py-4 border-b border-slate-100 shadow-sm z-10 bg-white" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4 p-2 -ml-2 rounded-full active:bg-slate-50">
          <LucideIcon name="ArrowLeft" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text className="text-slate-800 font-extrabold text-lg flex-1">Call Support</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="flex-1 px-5 pt-10" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>

        <View className="items-center mb-10 mt-6">
          <View className="bg-[#2CA01C] w-28 h-28 rounded-full items-center justify-center mb-6 shadow-inner relative">
            <LucideIcon name="PhoneOutgoing" size={48} color="#ffffff" />
            <View className="absolute top-2 right-2 w-5 h-5 bg-[#2CA01C] border-4 border-white rounded-full" />
          </View>
          <Text className="text-2xl font-extrabold text-slate-800 text-center mb-2">We're here to help.</Text>
          <Text className="text-sm font-medium text-slate-500 text-center px-4 leading-6">
            Our support agents are available to assist you with bookings, payments, and general inquiries.
          </Text>
        </View>

        <View className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm mb-6">
          <View className="flex-row justify-between items-center border-b border-slate-100 pb-4 mb-4">
            <View className="flex-row items-center">
              <LucideIcon name="Clock" size={20} color="#64748b" className="mr-3" />
              <Text className="text-slate-600 font-bold text-sm">Operating Hours</Text>
            </View>
            <Text className="text-slate-800 font-extrabold text-sm">24/7 Available</Text>
          </View>

          <View className="flex-row justify-between items-center border-b border-slate-100 pb-4 mb-4">
            <View className="flex-row items-center">
              <LucideIcon name="Globe" size={20} color="#64748b" className="mr-3" />
              <Text className="text-slate-600 font-bold text-sm">Language Support</Text>
            </View>
            <Text className="text-slate-800 font-extrabold text-sm">English, Hindi</Text>
          </View>

          <View className="flex-row justify-between items-center">
            <View className="flex-row items-center">
              <LucideIcon name="Activity" size={20} color="#64748b" className="mr-3" />
              <Text className="text-slate-600 font-bold text-sm">Avg. Wait Time</Text>
            </View>
            <Text className="text-[#2CA01C] font-extrabold text-sm">&lt; 1 min</Text>
          </View>
        </View>

        <TouchableOpacity 
          onPress={handleCall}
          className="bg-[#2CA01C] py-4 rounded-2xl items-center shadow-lg shadow-emerald-200 active:bg-[#248817] flex-row justify-center space-x-3 mt-4"
        >
          <LucideIcon name="Phone" size={20} color="#ffffff" />
          <Text className="text-white font-extrabold text-lg">Call {SUPPORT_NUMBER}</Text>
        </TouchableOpacity>

        <Text className="text-center text-slate-400 text-xs font-medium mt-6">
          Standard carrier charges may apply.
        </Text>

      </ScrollView>
    </SafeAreaView>
  );
};

export default CallSupportScreen;
