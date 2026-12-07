import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Switch, StyleSheet, Alert, RefreshControl, Modal, KeyboardAvoidingView, Platform } from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching for the
// remote avatar photo, consistent with the rest of the app's image usage.
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MainTabScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { BackButton } from '../components/BackButton';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { resolveImageUrl } from '../api/client';
import { useTabBarScrollHandler } from '../lib/useTabBarScrollHandler';
import ReanimatedAnimated from 'react-native-reanimated';
import { useBottomTabBarClearance } from '../lib/tabBarShared';
import { useResponsive } from '../lib/useResponsive';
import { useMembership } from '../lib/useMembership';
import { useFocusEffect } from '@react-navigation/native';
import { myPgApi, pgApi } from './rentals/pg/pgApi';

export const ProfileScreen: React.FC<MainTabScreenProps<'ProfileTab'>> = ({ navigation }) => {
  const { isTablet, isLargeTablet, layout } = useResponsive();
  const quickActionColumns = isLargeTablet ? 4 : isTablet ? 3 : 2;
  const quickActionWidthPercent = 100 / quickActionColumns - (quickActionColumns > 1 ? 1.5 : 0);
  const { walletBalance, rewardCoins, logout, user, checkAuth, loadBookings, setLanguage, cart, pushNotifications, setPushNotifications } = useStore(
    useShallow((state) => ({
      walletBalance: state.walletBalance,
      rewardCoins: state.rewardCoins,
      logout: state.logout,
      user: state.user,
      checkAuth: state.checkAuth,
      bookings: state.bookings,
      loadBookings: state.loadBookings,
      setLanguage: state.setLanguage,
      cart: state.cart,
      pushNotifications: state.pushNotifications,
      setPushNotifications: state.setPushNotifications,
    }))
  );
  const { t, language } = useTranslation();
  // Was a flat 110 — didn't account for the floating pill tab bar's actual
  // footprint (its lift-up offset + height + safe-area inset), so content
  // ended up hidden under it.
  const bottomTabBarClearance = useBottomTabBarClearance();

  // App preference states
  const [refreshing, setRefreshing] = useState(false);

  // Language modal state
  const [langModalVisible, setLangModalVisible] = useState(false);

  const handleScroll = useTabBarScrollHandler();
  const { membership } = useMembership();

  // PG stays found for this account's mobile number (a PG owner added them
  // as a tenant). "My PG" shows only when there is one.
  const [pgStays, setPgStays] = useState<any[]>([]);
  // PGs this account runs. "PG Management" shows only when there is one; the
  // first is made from a PG/Hostel listing (My Rental Properties → PG
  // Management).
  const [ownPgs, setOwnPgs] = useState<any[]>([]);
  useFocusEffect(
    React.useCallback(() => {
      if (!user) {
        setPgStays([]);
        setOwnPgs([]);
        return;
      }
      let live = true;
      myPgApi.stays().then((list: any[]) => live && setPgStays(list || [])).catch(() => {});
      // Only PGs Needs2U has approved PG Management for.
      pgApi.myPgs().then((list: any[]) => live && setOwnPgs((list || []).filter((p) => p.approvalStatus === 'approved'))).catch(() => {});
      return () => { live = false; };
    }, [user])
  );
  const pgPending = pgStays.find((s) => !s.confirmed);
  const pgCurrent = pgStays.find((s) => s.confirmed && s.status !== 'exited') || pgStays.find((s) => s.confirmed);
  // "My PG · Sri Sai PG": the PG's name on the button itself.
  const pgShown = pgPending || pgCurrent;
  const pgLabel = pgShown?.pg?.title ? `My PG · ${pgShown.pg.title}` : 'My PG';
  const pgSubtitle = pgPending
    ? "You've been added as a tenant here. Tap to confirm"
    : pgCurrent
      ? pgCurrent.status === 'exited'
        ? 'Past stay'
        : [pgCurrent.roomNo ? `Room ${pgCurrent.roomNo}` : null, pgCurrent.bedLabel ? `Bed ${pgCurrent.bedLabel}` : null, pgCurrent.balance > 0 ? 'Rent pending' : 'Room, rent & attendance'].filter(Boolean).join(' · ')
      : '';
  const ownPgSubtitle = ownPgs.length === 1
    ? `${ownPgs[0].name || ownPgs[0].title} · rooms, tenants, rent & ledger`
    : `${ownPgs.length} PGs · rooms, tenants, rent & ledger`;

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([checkAuth(), loadBookings()]);
    setRefreshing(false);
  };

  React.useEffect(() => {
    loadBookings();
  }, [loadBookings, user]);

  const handleLogout = () => {
    Alert.alert(
      t('log_out'),
      t('logout_confirm_msg'),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('log_out'),
          style: 'destructive',
          onPress: async () => {
            await logout();
            navigation.navigate('Splash');
          }
        }
      ]
    );
  };

  const renderProfileCard = (
    icon: string,
    label: string,
    subtitle: string,
    bgClass: string,
    iconColor: string,
    onPress?: () => void
  ) => {
    return (
      <TouchableOpacity
        activeOpacity={0.9}
        className="bg-white border border-slate-100/80 p-4 rounded-[24px] flex-row items-center justify-between shadow-sm mb-3 active:scale-[0.99] transition-all"
        onPress={onPress}
      >
        <View className="flex-row items-center flex-1 mr-4">
          <View className={`${bgClass} w-11 h-11 rounded-2xl items-center justify-center mr-3.5 shadow-inner`}>
            <LucideIcon name={icon} size={20} color={iconColor} />
          </View>
          <View className="flex-1">
            <Text className="text-slate-800 font-extrabold text-[14px] leading-5">{label}</Text>
            <Text className="text-slate-400 font-semibold text-[10.5px] mt-0.5">{subtitle}</Text>
          </View>
        </View>

        <LucideIcon name="ChevronRight" size={14} color="#94a3b8" />
      </TouchableOpacity>
    );
  };

  const renderPreferenceToggle = (
    icon: string,
    label: string,
    value: boolean,
    onValueChange: (val: boolean) => void,
    color: string,
    bg: string
  ) => {
    return (
      <View className="flex-row items-center justify-between py-1.5">
        <View className="flex-row items-center">
          <View className={`${bg} w-9 h-9 rounded-xl items-center justify-center mr-3.5 border border-slate-100/50`}>
            <LucideIcon name={icon} size={16} color={color} />
          </View>
          <Text className="text-slate-800 font-extrabold text-sm">{label}</Text>
        </View>
        <Switch
          value={value}
          onValueChange={onValueChange}
          trackColor={{ false: '#cbd5e1', true: '#a7f3d0' }}
          thumbColor={value ? '#2CA01C' : '#f1f5f9'}
        />
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* Header */}
      <View className="bg-[#F7F9FC] px-6 py-4 flex-row items-center justify-between" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <View className="flex-row items-center">
          <BackButton onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('HomeTab'))} style={{ marginRight: 12 }} />
          <Text className="text-slate-800 font-extrabold text-2xl tracking-tight">{t('my_profile')}</Text>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate('Cart')}
          className="p-2 rounded-full relative active:scale-95"
          style={{ backgroundColor: '#1D4ED8' }}
        >
          <LucideIcon name="ShoppingCart" size={20} color="#FFFFFF" />
          {cart.length > 0 && (
            <View className="absolute -top-0.5 -right-0.5 bg-[#083281] w-5 h-5 rounded-full items-center justify-center border-2 border-white">
              <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ReanimatedAnimated.ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1 px-5 pt-2"
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
        contentContainerStyle={{ paddingBottom: bottomTabBarClearance }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2CA01C" />}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {/* User Profile Card */}
        <View
          style={[styles.heroCard, { padding: 20, borderRadius: 28, marginBottom: 24, backgroundColor: '#D9FBEA' }]}
        >
          {/* Manage account — editing the profile and deleting the account
              live on the Account Settings sub-page. */}
          <TouchableOpacity
            onPress={() => navigation.navigate('AccountSettings')}
            accessibilityRole="button"
            accessibilityLabel="Account settings"
            className="absolute top-4 right-4 bg-white border border-slate-200 p-2.5 rounded-full active:scale-90 z-20"
          >
            <LucideIcon name="Settings" size={14} color="#0F172A" />
          </TouchableOpacity>

          <View className="flex-row items-center">
            {/* Circular Profile Photo — solid border in the app's accent green */}
            <View className="relative">
              <View style={{ padding: 3, borderRadius: 36, backgroundColor: '#5BAF93' }}>
                <View className="w-16 h-16 rounded-full bg-white items-center justify-center overflow-hidden">
                  {user?.avatar ? (
                    <Image source={{ uri: resolveImageUrl(user.avatar) || undefined }} className="w-16 h-16" contentFit="cover" />
                  ) : (
                    <LucideIcon name="User" size={38} color="#5BAF93" />
                  )}
                </View>
              </View>
              {/* Verified badge absolute on photo */}
              <View className="absolute bottom-0 right-0 bg-[#059669] border-2 border-white rounded-full p-0.5 items-center justify-center">
                <LucideIcon name="Check" size={8} color="#ffffff" />
              </View>
            </View>

            {/* User Details */}
            <View className="ml-4 flex-1 pr-8">
              <Text className="text-slate-900 font-extrabold text-lg tracking-tight">
                {user?.name ? `Hi, ${user.name.split(' ')[0]} 👋` : ''}
              </Text>

              <Text className="text-slate-600 font-bold text-xs mt-1.5" numberOfLines={1}>{user?.email || 'N/A'}</Text>
              <Text className="text-slate-600 font-bold text-xs mt-0.5">{user?.phone || 'No phone number'}</Text>
            </View>
          </View>

          {/* Balance Chips */}
          <View className="flex-row justify-between items-center mt-5 pt-4 border-t border-black/10 w-full">
            {/* Tapping a balance opens its page: Wallet, or Rewards. */}
            <TouchableOpacity
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Open wallet"
              onPress={() => navigation.navigate('Wallet')}
              className="bg-white border border-slate-200 rounded-2xl p-2.5 items-center flex-1 mr-2.5"
            >
              <Text className="text-slate-500 font-bold text-[9px] uppercase tracking-wider">Wallet</Text>
              <Text className="text-slate-900 font-bold text-sm mt-0.5">₹{Number(walletBalance || 0).toFixed(2)}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Open rewards"
              onPress={() => navigation.navigate('Rewards')}
              className="bg-white border border-slate-200 rounded-2xl p-2.5 items-center flex-1 mr-2.5"
            >
              <Text className="text-slate-500 font-bold text-[9px] uppercase tracking-wider">Rewards</Text>
              <Text className="text-slate-900 font-bold text-sm mt-0.5">{rewardCoins} pts</Text>
            </TouchableOpacity>
            {/* Tier from completed bookings (admin: Rewards > Membership Tiers) */}
            <TouchableOpacity
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Open membership tier"
              onPress={() => navigation.navigate('Rewards')}
              className="bg-white border border-slate-200 rounded-2xl p-2.5 items-center flex-1"
            >
              <Text className="text-slate-500 font-bold text-[9px] uppercase tracking-wider">Tier</Text>
              <Text
                className="font-bold text-[12px] mt-0.5"
                style={{ color: membership?.tier.color || '#0F172A' }}
                numberOfLines={1}
              >
                {membership ? `${membership.tier.name} Member` : '—'}
              </Text>
              {membership?.nextTier ? (
                <Text className="text-slate-400 font-semibold text-[8px] mt-0.5" numberOfLines={1}>
                  {membership.bookingsToNext} to {membership.nextTier.name}
                </Text>
              ) : null}
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Actions Grid */}
        <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-3 px-1">Quick Actions</Text>
        <View className="flex-row flex-wrap justify-between mb-5">
          {[
            { title: 'Wallet', subtitle: 'Add & manage money', icon: 'Wallet', color: '#083281', bg: '#EFF6FF', action: () => navigation.navigate('Wallet') },
            { title: 'Saved Address', subtitle: 'Manage locations', icon: 'MapPin', color: '#06B6D4', bg: '#ECFEFF', action: () => navigation.navigate('Address') },
            { title: 'Bookings', subtitle: 'Active & past services', icon: 'History', color: '#6366F1', bg: '#EEF2FF', action: () => navigation.navigate('Bookings') },
            { title: 'My Tickets', subtitle: 'Raise & track support tickets', icon: 'Ticket', color: '#0891B2', bg: '#ECFEFF', action: () => navigation.navigate('Tickets', { initialView: 'form' }) },
            { title: 'My B2B Posts', subtitle: 'Listings & buyer leads', icon: 'Briefcase', color: '#4F46E5', bg: '#EEF2FF', action: () => navigation.navigate('MyB2BBusinesses') },
            { title: 'Rewards & Tier', subtitle: 'View benefits', icon: 'Gift', color: '#D97706', bg: '#FFFBEB', action: () => navigation.navigate('Rewards') },
            { title: 'Coupons', subtitle: 'Discounts & offers', icon: 'Tag', color: '#EC4899', bg: '#FDF2F8', action: () => navigation.navigate('Coupons') },
            { title: 'Support Help', subtitle: 'FAQs & support tickets', icon: 'HelpCircle', color: '#2CA01C', bg: '#ECFDF5', action: () => navigation.navigate('Help') }
          ].map((action, index) => (
            <TouchableOpacity
              key={index}
              activeOpacity={0.9}
              onPress={action.action}
              style={{ width: `${quickActionWidthPercent}%` }}
              className="bg-white border border-slate-100/80 p-3.5 rounded-[24px] mb-3 flex-row items-center shadow-sm shadow-slate-100/10 active:scale-[0.98]"
            >
              <View style={{ backgroundColor: action.bg }} className="w-10 h-10 rounded-2xl items-center justify-center mr-3 shadow-inner">
                <LucideIcon name={action.icon} size={18} color={action.color} />
              </View>
              <View className="flex-1">
                <Text className="text-slate-800 font-extrabold text-xs" numberOfLines={1}>{action.title}</Text>
                <Text className="text-slate-400 font-semibold text-[9px] mt-0.5" numberOfLines={1}>{action.subtitle}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Account Details & Settings Section */}
        <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-3 px-1">{t('account_details')}</Text>
        <View className="mb-6">
          {/* Wallet, Rewards, Coupons, Tickets, Saved Address, Bookings and
              B2B Posts are in Quick Actions above, so they are not
              repeated here. */}
          {pgStays.length ? renderProfileCard('BedDouble', pgLabel, pgSubtitle, 'bg-blue-50/50', '#083281', () => navigation.navigate('MyPg')) : null}
          {renderProfileCard('Home', 'My Rental Properties', 'Manage your posted properties & tenant leads', 'bg-blue-50/50', '#083281', () => navigation.navigate('RentalsMyProperties'))}
          {ownPgs.length ? renderProfileCard('Building2', 'PG Management', ownPgSubtitle, 'bg-blue-50/50', '#083281', () => navigation.navigate('PgList')) : null}
          {renderProfileCard('Repeat', 'Subscriptions', 'Rental and B2B plans', 'bg-violet-50/50', '#7c3aed', () => navigation.navigate('Subscriptions'))}
          {renderProfileCard('Settings', 'Account Settings', 'Edit profile, addresses & account deletion', 'bg-purple-50/50', '#7c3aed', () => navigation.navigate('AccountSettings'))}
        </View>

        {/* App Preferences Settings */}
        <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-3 px-1">{t('notifications')}</Text>
        <View className="bg-white rounded-[28px] p-5 border border-slate-100 shadow-sm mb-6 space-y-2">
          {renderPreferenceToggle('Bell', t('push_notifications'), pushNotifications, setPushNotifications, '#6366F1', 'bg-primary-50/50')}
          <View className="h-[1px] bg-slate-50 w-full my-1" />
          <TouchableOpacity 
            onPress={() => setLangModalVisible(true)}
            className="flex-row items-center justify-between py-1.5 active:opacity-70"
          >
            <View className="flex-row items-center">
              <View className="bg-amber-50/50 w-9 h-9 rounded-xl items-center justify-center mr-3.5 border border-slate-100/50">
                <LucideIcon name="Languages" size={16} color="#d97706" />
              </View>
              <Text className="text-slate-800 font-extrabold text-sm">Language</Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-slate-400 font-extrabold text-xs mr-2">
                {language === 'en' ? 'English' :
                 language === 'te' ? 'తెలుగు (Telugu)' :
                 language === 'hi' ? 'हिंदी (Hindi)' :
                 language === 'ta' ? 'தமிழ் (Tamil)' :
                 language === 'ml' ? 'മലയാളം (Malayalam)' :
                 language === 'kn' ? 'ಕನ್ನಡ (Kannada)' : 'English'}
              </Text>
              <LucideIcon name="ChevronRight" size={14} color="#94a3b8" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Live chat, call us, tickets, FAQs, privacy and terms are on the
            Help & Support page (Quick Actions → Support Help). */}

        {/* Log Out CTA */}
        <TouchableOpacity
          className="border-2 border-red-500/80 bg-red-50/30 py-4 rounded-[20px] flex-row items-center justify-center mb-6 active:bg-red-50 active:scale-[0.98] transition-all"
          onPress={handleLogout}
        >
          <LucideIcon name="LogOut" size={16} color="#ef4444" className="mr-2" />
          <Text className="text-red-500 font-extrabold text-sm">{t('log_out')}</Text>
        </TouchableOpacity>
      </ReanimatedAnimated.ScrollView>
      </KeyboardAvoidingView>

      {/* Language Selection Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={langModalVisible}
        onRequestClose={() => setLangModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <View className="items-center mb-4">
              <Text className="text-base font-bold text-slate-800 text-center uppercase tracking-wider">
                {t('select_language')}
              </Text>
              <Text className="text-[10px] text-slate-400 font-bold text-center mt-1 uppercase">
                {t('choose_language')}
              </Text>
            </View>

            <View className="my-2">
              {[
                { code: 'en' as const, label: 'English', subLabel: 'English' },
                { code: 'te' as const, label: 'తెలుగు', subLabel: 'Telugu' },
                { code: 'hi' as const, label: 'हिंदी', subLabel: 'Hindi' },
                { code: 'ta' as const, label: 'தமிழ்', subLabel: 'Tamil' },
                { code: 'ml' as const, label: 'മലയാളം', subLabel: 'Malayalam' },
                { code: 'kn' as const, label: 'ಕನ್ನಡ', subLabel: 'Kannada' },
              ].map((lang) => {
                const isSelected = language === lang.code;
                return (
                  <TouchableOpacity
                    key={lang.code}
                    onPress={() => {
                      setLanguage(lang.code);
                      setLangModalVisible(false);
                    }}
                    className={`flex-row items-center justify-between p-3.5 rounded-[20px] border mb-2.5 active:scale-98 ${isSelected
                      ? 'border-[#083281] bg-primary-50/50'
                      : 'border-slate-100 bg-white'
                      }`}
                  >
                    <View className="flex-row items-center">
                      <View
                        className={`w-8 h-8 rounded-full justify-center items-center mr-3 ${isSelected ? 'bg-[#083281]' : 'bg-slate-100'
                          }`}
                      >
                        <Text className={`font-extrabold text-[10px] ${isSelected ? 'text-white' : 'text-slate-500'}`}>
                          {lang.code.toUpperCase()}
                        </Text>
                      </View>
                      <View>
                        <Text className={`font-extrabold text-sm ${isSelected ? 'text-[#083281]' : 'text-slate-800'}`}>
                          {lang.label}
                        </Text>
                        <Text className="text-[9px] font-bold text-slate-400 mt-0.5">
                          {lang.subLabel}
                        </Text>
                      </View>
                    </View>
                    {isSelected && (
                      <View className="w-5 h-5 bg-[#083281] rounded-full justify-center items-center">
                        <LucideIcon name="Check" size={11} color="#ffffff" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: 28,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 32,
    padding: 24,
    width: '100%',
    maxWidth: 340,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
});

export default ProfileScreen;
