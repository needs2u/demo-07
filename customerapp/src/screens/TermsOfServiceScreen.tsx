import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useResponsive } from '../lib/useResponsive';

export const TermsOfServiceScreen: React.FC<RootStackScreenProps<'TermsOfService'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="flex-row items-center px-5 py-4 border-b border-slate-100 shadow-sm z-10 bg-white" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4 p-2 -ml-2 rounded-full active:bg-slate-50">
          <LucideIcon name="ArrowLeft" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text className="text-slate-800 font-extrabold text-lg flex-1">Terms of Service</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="flex-1 px-5 pt-6 bg-slate-50" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <View className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm mb-6">
          <Text className="text-xl font-extrabold text-slate-800 mb-2">Legal Agreement</Text>
          <Text className="text-xs font-semibold text-slate-400 mb-4">Last Updated: October 2026</Text>
          <Text className="text-sm font-medium text-slate-600 leading-6">
            By accessing or using the Needs2U application, you agree to be bound by these Terms of Service and our Privacy Policy. Please read them carefully.
          </Text>
        </View>

        <View className="space-y-6 pb-12 px-2">
          <View>
            <Text className="text-base font-extrabold text-slate-800 mb-2">1. Use of Services</Text>
            <Text className="text-sm text-slate-500 leading-6">
              You must be at least 18 years old to use our services. You agree to provide accurate information when creating an account and booking services. We reserve the right to suspend accounts that violate our community guidelines.
            </Text>
          </View>

          <View>
            <Text className="text-base font-extrabold text-slate-800 mb-2">2. Payments & Cancellations</Text>
            <Text className="text-sm text-slate-500 leading-6">
              Payments are securely processed via our payment gateways. Cancellations made within 2 hours of the scheduled service may incur a cancellation fee of up to 50% of the booking cost.
            </Text>
          </View>

          <View>
            <Text className="text-base font-extrabold text-slate-800 mb-2">3. Limitation of Liability</Text>
            <Text className="text-sm text-slate-500 leading-6">
              While we stringently verify all professionals, Needs2U acts as an intermediary platform connecting users with independent contractors. We are not directly liable for damages resulting from service execution.
            </Text>
          </View>

          <View>
            <Text className="text-base font-extrabold text-slate-800 mb-2">4. Dispute Resolution</Text>
            <Text className="text-sm text-slate-500 leading-6">
              Any disputes arising from these terms will be resolved through arbitration in the jurisdiction of Hyderabad, India, in accordance with applicable laws.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default TermsOfServiceScreen;
