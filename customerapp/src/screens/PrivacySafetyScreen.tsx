import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useResponsive } from '../lib/useResponsive';

export const PrivacySafetyScreen: React.FC<RootStackScreenProps<'PrivacySafety'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="flex-row items-center px-5 py-4 border-b border-slate-100 shadow-sm z-10 bg-white" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4 p-2 -ml-2 rounded-full active:bg-slate-50">
          <LucideIcon name="ArrowLeft" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text className="text-slate-800 font-extrabold text-lg flex-1">Privacy & Safety</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="flex-1 px-5 pt-6 bg-slate-50" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <View className="items-center mb-6">
          <View className="bg-[#2CA01C] w-20 h-20 rounded-full items-center justify-center mb-4">
            <LucideIcon name="ShieldCheck" size={40} color="#ffffff" />
          </View>
          <Text className="text-xl font-extrabold text-slate-800 text-center">Your Safety is our Priority</Text>
          <Text className="text-sm font-medium text-slate-500 text-center mt-2 leading-5 px-4">
            We employ industry-leading security measures to protect your personal data and ensure a safe booking experience.
          </Text>
        </View>

        <View className="space-y-4 pb-12">
          {/* Section 1 */}
          <View className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <View className="flex-row items-center mb-3">
              <View className="bg-primary-50 p-2 rounded-full mr-3">
                <LucideIcon name="Lock" size={20} color="#083281" />
              </View>
              <Text className="text-slate-800 font-bold text-base flex-1">Data Encryption</Text>
            </View>
            <Text className="text-slate-500 text-sm leading-5">
              All your personal data, including payment information and addresses, are encrypted using AES-256 bank-level encryption. We do not sell your personal data to third parties.
            </Text>
          </View>

          {/* Section 2 */}
          <View className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <View className="flex-row items-center mb-3">
              <View className="bg-orange-50 p-2 rounded-full mr-3">
                <LucideIcon name="UserCheck" size={20} color="#ea580c" />
              </View>
              <Text className="text-slate-800 font-bold text-base flex-1">Verified Professionals</Text>
            </View>
            <Text className="text-slate-500 text-sm leading-5">
              Every worker and professional on our platform undergoes a strict 5-step background verification process, including identity checks, criminal record checks, and skill assessments.
            </Text>
          </View>

          {/* Section 3 */}
          <View className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <View className="flex-row items-center mb-3">
              <View className="bg-red-50 p-2 rounded-full mr-3">
                <LucideIcon name="AlertTriangle" size={20} color="#dc2626" />
              </View>
              <Text className="text-slate-800 font-bold text-base flex-1">SOS & Emergency Support</Text>
            </View>
            <Text className="text-slate-500 text-sm leading-5">
              During an active booking, you have access to an SOS button that immediately connects you to our 24/7 dedicated safety response team and alerts local authorities if necessary.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default PrivacySafetyScreen;
