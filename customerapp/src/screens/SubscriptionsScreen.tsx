import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import apiClient from '../api/client';
import { useResponsive } from '../lib/useResponsive';

export const SubscriptionsScreen: React.FC<RootStackScreenProps<'Subscriptions'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const { t } = useTranslation();
  const [plans, setPlans] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchSubscriptionsData = async () => {
    try {
      setErrorMsg(null);
      const [plansRes, companiesRes] = await Promise.all([
        apiClient.get('/subscriptions'),
        apiClient.get('/companies')
      ]);
      setPlans(plansRes.data || []);
      setCompanies(companiesRes.data || []);
    } catch (error: any) {
      console.error('Error fetching subscriptions data:', error);
      setErrorMsg(error?.message || 'Failed to fetch subscription data');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSubscriptionsData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchSubscriptionsData();
  };

  const getStatusBgClass = (status?: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'active') return 'bg-[#eaf5e8] text-[#2CA01C] border border-[#2CA01C]/50';
    if (s === 'pending') return 'bg-amber-50 text-amber-600 border border-amber-100/50';
    return 'bg-slate-50 text-slate-500 border border-slate-200/50';
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100 flex-row items-center justify-between" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <TouchableOpacity 
          className="bg-slate-50 border border-slate-100 p-2.5 rounded-full mr-4 active:scale-95"
          onPress={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('Main', { screen: 'ProfileTab' });
            }
          }}
        >
          <LucideIcon name="ArrowLeft" size={18} color="#1E293B" />
        </TouchableOpacity>
        <Text className="text-slate-800 font-extrabold text-lg flex-1">Subscriptions</Text>
        <View className="w-10" />
      </View>

      {isLoading ? (
        <View className="flex-1 justify-center items-center">
          <ActivityIndicator size="large" color="#083281" />
          <Text className="text-slate-400 font-bold text-xs mt-3 uppercase tracking-widest">Loading Plans...</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          className="flex-1 px-5 pt-5 pb-10"
          style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#083281" />}
        >
          {errorMsg && (
            <View className="bg-rose-50 border border-rose-100 p-4 rounded-[22px] mb-4 flex-row items-center">
              <LucideIcon name="AlertTriangle" size={16} color="#E11D48" className="mr-2" />
              <Text className="text-rose-600 font-bold text-xs flex-1">Error: {errorMsg}</Text>
            </View>
          )}

          {/* Subscriptions Section */}
          <View className="mb-6">
            <View className="flex-row items-center mb-3.5 px-1">
              <LucideIcon name="Repeat" size={16} color="#083281" className="mr-2" />
              <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider">Subscriptions</Text>
            </View>
            
            {plans.length > 0 ? (
              plans.map((plan) => (
                <View 
                  key={plan.id}
                  className="bg-white border border-slate-100 p-4.5 rounded-[22px] shadow-sm shadow-slate-100/20 mb-3.5 flex-row items-center justify-between"
                >
                  <View className="flex-1 mr-4">
                    <View className="flex-row items-center">
                      <Text className="text-slate-800 font-extrabold text-[15px]">{plan.name}</Text>
                      <View className={`ml-2 px-2.5 py-0.5 rounded-full ${getStatusBgClass(plan.status)}`}>
                        <Text className="text-[9px] font-bold uppercase tracking-wider">{plan.status || 'Active'}</Text>
                      </View>
                    </View>
                    <Text className="text-slate-400 text-xs font-bold mt-1.5">
                      Subscribers: <Text className="text-slate-700 font-bold">{plan.subs || 0}</Text>
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-[#083281] font-bold text-lg">{plan.price}</Text>
                    <Text className="text-[9px] text-slate-400 font-bold uppercase mt-0.5">Recurring</Text>
                  </View>
                </View>
              ))
            ) : (
              <View className="bg-white border border-slate-100/80 p-6 rounded-[22px] items-center justify-center shadow-inner">
                <Text className="text-slate-400 font-bold text-xs text-center">No subscriptions plans available.</Text>
              </View>
            )}
          </View>

          {/* Enterprise Subscriptions Section */}
          <View className="mb-12">
            <View className="flex-row items-center mb-3.5 px-1">
              <LucideIcon name="Briefcase" size={16} color="#2CA01C" className="mr-2" />
              <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider">Enterprise Subscriptions</Text>
            </View>

            {companies.length > 0 ? (
              companies.map((company) => (
                <View 
                  key={company.id}
                  className="bg-white border border-slate-100 p-4.5 rounded-[22px] shadow-sm shadow-slate-100/20 mb-3.5"
                >
                  <View className="flex-row justify-between items-start mb-3">
                    <View className="flex-1 mr-2">
                      <Text className="text-slate-800 font-extrabold text-[15px]">{company.name}</Text>
                      <Text className="text-slate-400 text-xxs font-bold mt-0.5 uppercase tracking-wider">{company.industry || 'Enterprise'}</Text>
                    </View>
                    <View className={`px-2.5 py-0.5 rounded-full ${getStatusBgClass(company.status)}`}>
                      <Text className="text-[9px] font-bold uppercase tracking-wider">{company.status || 'Active'}</Text>
                    </View>
                  </View>

                  <View className="flex-row justify-between items-center border-t border-slate-50 pt-3">
                    <View>
                      <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Contract Value</Text>
                      <Text className="text-[#083281] font-extrabold text-sm mt-0.5">{company.contract || 'N/A'}</Text>
                    </View>
                    <View className="items-center">
                      <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">SLA</Text>
                      <Text className="text-[#2CA01C] font-extrabold text-sm mt-0.5">{company.sla || '100%'}</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Employees</Text>
                      <Text className="text-slate-700 font-extrabold text-sm mt-0.5">{company.employees || 0}</Text>
                    </View>
                  </View>
                </View>
              ))
            ) : (
              <View className="bg-white border border-slate-100/80 p-6 rounded-[22px] items-center justify-center shadow-inner">
                <Text className="text-slate-400 font-bold text-xs text-center">No enterprise subscriptions available.</Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

export default SubscriptionsScreen;
