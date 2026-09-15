import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, LayoutAnimation, UIManager, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useResponsive } from '../lib/useResponsive';

// Note: In React Native New Architecture, LayoutAnimation works without this flag
// and calling it throws a warning.
const FAQS = [
  {
    id: 1,
    question: "How do I cancel a booking?",
    answer: "You can cancel a booking by navigating to the 'Bookings' tab, selecting the specific booking, and tapping 'Cancel Booking'. Please note that cancellations made within 2 hours of the scheduled time may incur a fee."
  },
  {
    id: 2,
    question: "What payment methods are accepted?",
    answer: "We accept all major Credit/Debit Cards, UPI, Net Banking, and wallet payments (including the in-app Needs2U Wallet)."
  },
  {
    id: 3,
    question: "How are the professionals verified?",
    answer: "Every professional undergoes a 5-step background check which includes identity verification, criminal record checks, reference checks, and a skill assessment test before they are onboarded."
  },
  {
    id: 4,
    question: "What if the worker damages my property?",
    answer: "We have an insurance policy covering damages up to ₹10,000 caused directly during service execution. Please contact Support immediately via the SOS button or Help tab to file a claim."
  },
  {
    id: 5,
    question: "Can I reschedule my booking?",
    answer: "Yes, you can reschedule your booking free of charge up to 4 hours before the service time. Go to the Bookings tab, select your booking, and tap 'Reschedule'."
  }
];

export const SupportFAQScreen: React.FC<RootStackScreenProps<'SupportFAQ'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const toggleExpand = (id: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="flex-row items-center px-5 py-4 border-b border-slate-100 shadow-sm z-10 bg-white" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4 p-2 -ml-2 rounded-full active:bg-slate-50">
          <LucideIcon name="ArrowLeft" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text className="text-slate-800 font-extrabold text-lg flex-1">Support & FAQs</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="flex-1 px-5 pt-6 bg-slate-50" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        
        {/* Contact Banner */}
        <View className="bg-primary-brand p-5 rounded-2xl shadow-md mb-8 flex-row items-center justify-between">
          <View className="flex-1 pr-4">
            <Text className="text-white font-extrabold text-lg mb-1">Still need help?</Text>
            <Text className="text-white/80 text-xs font-semibold">Our 24/7 support team is just a tap away.</Text>
          </View>
          <TouchableOpacity className="bg-white p-3 rounded-full shadow-sm">
            <LucideIcon name="MessageCircle" size={24} color="#063970" />
          </TouchableOpacity>
        </View>

        <Text className="text-lg font-extrabold text-slate-800 mb-4 px-1">Frequently Asked Questions</Text>

        <View className="pb-12 space-y-3">
          {FAQS.map((faq) => {
            const isExpanded = expandedId === faq.id;
            return (
              <TouchableOpacity 
                key={faq.id}
                onPress={() => toggleExpand(faq.id)}
                activeOpacity={0.8}
                className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden"
              >
                <View className="flex-row items-center justify-between p-4">
                  <Text className="text-slate-800 font-bold text-sm flex-1 mr-4">{faq.question}</Text>
                  <View className={`p-1.5 rounded-full ${isExpanded ? 'bg-primary-brand' : 'bg-slate-50'}`}>
                    <LucideIcon 
                      name={isExpanded ? 'ChevronUp' : 'ChevronDown'} 
                      size={16} 
                      color={isExpanded ? '#ffffff' : '#64748b'} 
                    />
                  </View>
                </View>
                
                {isExpanded && (
                  <View className="px-4 pb-4 pt-1 border-t border-slate-50">
                    <Text className="text-slate-500 text-sm leading-6 font-medium">
                      {faq.answer}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default SupportFAQScreen;
