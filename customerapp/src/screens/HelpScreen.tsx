import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MainTabScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import apiClient from '../api/client';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useBottomTabBarClearance } from '../lib/tabBarShared';
import { useResponsive } from '../lib/useResponsive';

interface FAQ {
  id: number;
  question: string;
  answer: string;
}

const FAQS: FAQ[] = [
  { id: 1, question: 'How do I book a helper on Needs2U?', answer: 'Go to the Dashboard, select a service category and sub-service, choose a helper matching your location and pricing, fill in the date and time details, and click "Confirm Booking".' },
  { id: 2, question: 'Can I reschedule an active booking?', answer: 'Yes! You can reschedule or cancel bookings directly from the Bookings tab prior to the helper departing for your location.' },
  { id: 3, question: 'How does payment work?', answer: 'Needs2U supports multiple payment modes including credit from your virtual Needs2U Wallet, UPI payments, and cash directly to the helper upon service completion.' },
  { id: 4, question: 'Are helpers verified?', answer: 'Yes, every registered helper undergoes professional skill verification and a comprehensive third-party background and identity check for safety.' }
];

export const HelpScreen: React.FC<MainTabScreenProps<'HelpTab'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const { t } = useTranslation();
  const { user } = useStore(
    useShallow((state) => ({ user: state.user }))
  );
  // Was `pb-12` (48px) on the ScrollView's own style, which insets the
  // viewport but doesn't add real scrollable distance the way
  // contentContainerStyle does — content still ended up under the bar.
  const bottomTabBarClearance = useBottomTabBarClearance();

  // Ticket Form States
  const [] = useState('');
  const [] = useState('');
  const [] = useState('Payment');
  const [] = useState(false);


  // Ticket Tracking
  const [, setTickets] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchMyTickets();
    setRefreshing(false);
  };

  const fetchMyTickets = async () => {
    if (!user) return;
    try {
      const res = await apiClient.get(`/tickets/user/${user.id}`);
      setTickets(res.data);
    } catch (err) {
      console.log('Failed to fetch tickets', err);
    }
  };

  React.useEffect(() => {
    fetchMyTickets();
  }, [user]);

  const toggleFaq = (id: number) => {
    setExpandedFaq(expandedFaq === id ? null : id);
  };


  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <Text className="text-slate-800 font-extrabold text-lg">{t('help_support')}</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1 px-5 pt-4"
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
        contentContainerStyle={{ paddingBottom: bottomTabBarClearance }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#063970" />}
      >
        {/* Support CTA Cards */}
        <View className="flex-row space-x-3 mb-6">
          {/* Chat Card — card itself now takes the icon's former background
              color; the icon has no separate pill behind it anymore. */}
          <TouchableOpacity
            className="bg-primary-50 border border-slate-100 p-4 rounded-3xl items-center flex-1 shadow-sm active:bg-primary-100"
            onPress={() => navigation.navigate('LiveChat')}
          >
            <View className="bg-white p-3 rounded-full mb-3">
              <LucideIcon name="MessageSquare" size={24} color="#063970" />
            </View>
            <Text className="text-slate-800 font-extrabold text-sm text-center">{t('live_chat')}</Text>
            <Text className="text-slate-400 text-xxs font-semibold mt-0.5 text-center">{t('live_chat_desc')}</Text>
          </TouchableOpacity>

          {/* Call Card — same treatment. */}
          <TouchableOpacity
            className="border border-slate-100 p-4 rounded-3xl items-center flex-1 shadow-sm"
            style={{ backgroundColor: '#eaf5e8' }}
            onPress={() => navigation.navigate('CallSupport')}
          >
            <View className="bg-white p-3 rounded-full mb-3">
              <LucideIcon name="PhoneCall" size={24} color="#2CA01C" />
            </View>
            <Text className="text-slate-800 font-extrabold text-sm text-center">{t('call_us')}</Text>
            <Text className="text-slate-400 text-xxs font-semibold mt-0.5 text-center">{t('call_us_desc')}</Text>
          </TouchableOpacity>
        </View>

        {/* FAQs Section */}
        <View className="mb-6">
          <Text className="text-slate-800 font-extrabold text-base mb-3.5">{t('faqs_title')}</Text>
          
          <View className="space-y-2">
            {FAQS.map((faq) => {
              const isExpanded = expandedFaq === faq.id;
              const question = t(`faq_${faq.id}_question`) || faq.question;
              const answer = t(`faq_${faq.id}_answer`) || faq.answer;
              return (
                <View 
                  key={faq.id}
                  className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm"
                >
                  <TouchableOpacity
                    className="flex-row items-center justify-between p-4"
                    onPress={() => toggleFaq(faq.id)}
                  >
                    <Text className="text-slate-800 font-extrabold text-sm flex-1 mr-4">
                      {question}
                    </Text>
                    <LucideIcon 
                      name={isExpanded ? 'ChevronUp' : 'ChevronDown'} 
                      size={16} 
                      color="#475569" 
                    />
                  </TouchableOpacity>
                  
                  {isExpanded && (
                    <View className="px-4 pb-4 border-t border-slate-50 pt-3">
                      <Text className="text-slate-500 font-medium text-xs leading-5">
                        {answer}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </View>


      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  submitBtn: {
    backgroundColor: '#063970',
  }
});

export default HelpScreen;
