import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MainTabScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { BackButton } from '../components/BackButton';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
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
    <SafeAreaView className="flex-1" style={{ backgroundColor: HELP.pageBg }}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={[{ backgroundColor: '#ffffff', paddingHorizontal: 22, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#EEF0F4', flexDirection: 'row', alignItems: 'center' }, isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : null]}>
        <BackButton onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('HomeTab'))} style={{ marginRight: 12 }} />
        <Text style={{ color: HELP.text, fontSize: 20, fontWeight: '500' }}>{t('help_support')}</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1"
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 20, paddingBottom: bottomTabBarClearance }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#063970" />}
      >
        {/* Support cards: Live Chat (blue) and Call Us (green) */}
        <View style={{ flexDirection: 'row', marginBottom: 26 }}>
          <TouchableOpacity
            activeOpacity={0.85}
            accessibilityRole="button"
            onPress={() => navigation.navigate('LiveChat')}
            style={{ flex: 1, marginRight: 7, borderRadius: 24, borderWidth: 1.5, borderColor: HELP.blueBorder, overflow: 'hidden' }}
          >
            <LinearGradient colors={HELP.blueFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.supportCard}>
              <View style={styles.supportIcon}>
                <LucideIcon name="MessageSquare" size={24} color={HELP.blue} />
              </View>
              <Text style={styles.supportTitle}>{t('live_chat')}</Text>
              <View style={[styles.supportPill, { borderColor: HELP.blueBorder }]}>
                <Text style={[styles.supportPillText, { color: HELP.blue }]} numberOfLines={1}>{t('live_chat_desc')}</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            accessibilityRole="button"
            onPress={() => navigation.navigate('CallSupport')}
            style={{ flex: 1, marginLeft: 7, borderRadius: 24, borderWidth: 1.5, borderColor: HELP.greenBorder, overflow: 'hidden' }}
          >
            <LinearGradient colors={HELP.greenFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.supportCard}>
              <View style={styles.supportIcon}>
                <LucideIcon name="PhoneCall" size={24} color={HELP.green} />
              </View>
              <Text style={styles.supportTitle}>{t('call_us')}</Text>
              <View style={[styles.supportPill, { borderColor: HELP.greenBorder }]}>
                <Text style={[styles.supportPillText, { color: HELP.green }]} numberOfLines={1}>{t('call_us_desc')}</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* More help: what used to sit in Profile's "Help & Support" section. */}
        <View style={[styles.faqCard, { marginBottom: 26 }]}>
          {[
            { icon: 'Ticket', color: '#0891B2', bg: '#ECFEFF', title: 'My Tickets', sub: 'Raise & track support tickets', go: () => navigation.navigate('Tickets' as any, { initialView: 'form' } as any) },
            { icon: 'HelpCircle', color: '#b45309', bg: '#FFFBEB', title: t('support_faqs'), sub: 'FAQs, guides & support tickets', go: () => navigation.navigate('SupportFAQ' as any) },
            { icon: 'ShieldAlert', color: '#475569', bg: '#F1F5F9', title: t('privacy_safety'), sub: 'Privacy guidelines & account security policies', go: () => navigation.navigate('PrivacySafety' as any) },
            { icon: 'FileText', color: '#dc2626', bg: '#FEF2F2', title: t('terms_service'), sub: 'App terms & legal policies', go: () => navigation.navigate('TermsOfService' as any) },
          ].map((row, i) => (
            <TouchableOpacity
              key={row.title}
              activeOpacity={0.8}
              accessibilityRole="button"
              onPress={row.go}
              style={[styles.moreRow, i ? { borderTopWidth: 1, borderTopColor: '#F1F3F7' } : null]}
            >
              <View style={[styles.moreIcon, { backgroundColor: row.bg }]}>
                <LucideIcon name={row.icon} size={19} color={row.color} />
              </View>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={{ color: HELP.text, fontSize: 15, fontWeight: '500' }}>{row.title}</Text>
                <Text style={{ color: '#64748B', fontSize: 12, marginTop: 2 }} numberOfLines={1}>{row.sub}</Text>
              </View>
              <LucideIcon name="ChevronRight" size={16} color="#94a3b8" />
            </TouchableOpacity>
          ))}
        </View>

        {/* FAQs */}
        <Text style={{ color: HELP.text, fontSize: 17, fontWeight: '500', marginBottom: 10, marginLeft: 2 }}>{t('faqs_title')}</Text>

        {FAQS.map((faq) => {
          const isExpanded = expandedFaq === faq.id;
          const question = t(`faq_${faq.id}_question`) || faq.question;
          const answer = t(`faq_${faq.id}_answer`) || faq.answer;
          return (
            <View key={faq.id} style={styles.faqCard}>
              <TouchableOpacity
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ expanded: isExpanded }}
                onPress={() => toggleFaq(faq.id)}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 18 }}
              >
                <Text style={{ color: HELP.text, fontSize: 15, fontWeight: '400', flex: 1, marginRight: 12 }}>{question}</Text>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: HELP.chevronBg, alignItems: 'center', justifyContent: 'center' }}>
                  <LucideIcon name={isExpanded ? 'ChevronUp' : 'ChevronDown'} size={18} color="#475569" />
                </View>
              </TouchableOpacity>

              {isExpanded && (
                <View style={{ paddingHorizontal: 18, paddingBottom: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F1F3F7' }}>
                  <Text style={{ color: '#64748B', fontSize: 13, fontWeight: '400', lineHeight: 20 }}>{answer}</Text>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
};

// The Help screen's own palette.
const HELP = {
  pageBg: '#F4F6FA',
  text: '#111827',
  blue: '#1D4ED8',
  blueBorder: '#BFD4FB',
  blueFill: ['#EFF5FF', '#DCE8FD'] as [string, string],
  green: '#15803D',
  greenBorder: '#BDF0CF',
  greenFill: ['#EFFDF4', '#DCFCE7'] as [string, string],
  chevronBg: '#EEF1F6',
};

const styles = StyleSheet.create({
  supportCard: { alignItems: 'center', paddingTop: 28, paddingBottom: 26, paddingHorizontal: 10 },
  supportIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  supportTitle: { color: '#111827', fontSize: 16, fontWeight: '500', textAlign: 'center' },
  supportPill: { marginTop: 8, borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.45)', maxWidth: '100%' },
  supportPillText: { fontSize: 11, fontWeight: '500' },
  moreRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16 },
  moreIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  faqCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E6E9EF',
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
});

export default HelpScreen;
