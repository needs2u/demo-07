import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { BackButton } from '../components/BackButton';
import { DeleteAccountModal } from '../components/DeleteAccountModal';
import { useTranslation } from '../constants/translations';
import { resolveImageUrl } from '../api/client';
import { useResponsive } from '../lib/useResponsive';

// "Account Settings" sub-page, reached from Profile. Holds the account-level
// actions that don't belong on the main Profile page: editing profile
// details, sign-in security, and the account-deletion request (kept in its
// own danger zone at the bottom, the way Uber/Swiggy/Urban Company lay out
// their account pages).
export const AccountSettingsScreen: React.FC<RootStackScreenProps<'AccountSettings'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const { user } = useStore(useShallow((state) => ({ user: state.user })));
  const { t } = useTranslation();
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : null;

  const renderRow = (icon: string, color: string, bg: string, label: string, subtitle: string, onPress: () => void, isLast = false) => (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      className={`flex-row items-center px-4 py-3.5 ${isLast ? '' : 'border-b border-slate-100'}`}
    >
      <View style={{ backgroundColor: bg }} className="w-10 h-10 rounded-2xl items-center justify-center mr-3.5">
        <LucideIcon name={icon} size={18} color={color} />
      </View>
      <View className="flex-1 mr-3">
        <Text className="text-slate-800 font-extrabold text-[14px]">{label}</Text>
        <Text className="text-slate-400 font-semibold text-[11px] mt-0.5" numberOfLines={1}>{subtitle}</Text>
      </View>
      <LucideIcon name="ChevronRight" size={16} color="#94a3b8" />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView className="flex-1 bg-[#F7F9FC]" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* Header */}
      <View
        className="flex-row items-center px-5 py-4 bg-white border-b border-slate-100"
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
      >
        <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 12 }} />
        <Text className="text-slate-800 font-extrabold text-lg flex-1">Account Settings</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1 px-5"
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 40 }}
      >
        {/* Account summary — tapping it edits the profile */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => navigation.navigate('EditProfile')}
          className="bg-white rounded-[24px] p-4 border border-slate-100 flex-row items-center shadow-sm"
        >
          <View style={{ padding: 3, borderRadius: 34, backgroundColor: '#5BAF93' }}>
            <View className="w-14 h-14 rounded-full bg-white items-center justify-center overflow-hidden">
              {user?.avatar ? (
                <Image source={{ uri: resolveImageUrl(user.avatar) || undefined }} className="w-14 h-14" contentFit="cover" />
              ) : (
                <LucideIcon name="User" size={30} color="#5BAF93" />
              )}
            </View>
          </View>
          <View className="flex-1 ml-4">
            <Text className="text-slate-900 font-extrabold text-base" numberOfLines={1}>{user?.name || 'Your Account'}</Text>
            <Text className="text-slate-500 font-semibold text-xs mt-1" numberOfLines={1}>{user?.email || 'No email added'}</Text>
            <Text className="text-slate-500 font-semibold text-xs mt-0.5" numberOfLines={1}>{user?.phone || 'No phone number'}</Text>
            {memberSince ? (
              <Text className="text-slate-400 font-bold text-[10px] mt-1.5 uppercase tracking-wider">Member since {memberSince}</Text>
            ) : null}
          </View>
          <View className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-full flex-row items-center">
            <LucideIcon name="Edit3" size={12} color="#0F172A" />
            <Text className="text-slate-800 font-bold text-[11px] ml-1">Edit</Text>
          </View>
        </TouchableOpacity>

        {/* Profile & security */}
        <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider mt-6 mb-3 px-1">Profile & Security</Text>
        <View className="bg-white rounded-[24px] border border-slate-100 overflow-hidden shadow-sm">
          {renderRow('User', '#7c3aed', '#F5F3FF', 'Edit Profile', 'Name, email, phone & profile photo', () => navigation.navigate('EditProfile'))}
          {renderRow('Lock', '#2563EB', '#EFF6FF', 'Change Password', 'Update password with OTP verification', () => navigation.navigate('ChangePassword'))}
          {renderRow('MapPin', '#06B6D4', '#ECFEFF', 'Saved Addresses', 'Manage your service locations', () => navigation.navigate('Address'))}
          {renderRow('ShieldCheck', '#475569', '#F1F5F9', t('privacy_safety'), 'How we protect your data & account', () => navigation.navigate('PrivacySafety'), true)}
        </View>

        {/* Danger zone */}
        <Text className="text-red-500 text-xs font-bold uppercase tracking-wider mt-6 mb-3 px-1">Danger Zone</Text>
        <View className="bg-white rounded-[24px] border border-red-100 p-4 shadow-sm">
          <View className="flex-row items-start">
            <View className="w-10 h-10 rounded-2xl items-center justify-center mr-3.5 bg-red-50">
              <LucideIcon name="Trash2" size={18} color="#ef4444" />
            </View>
            <View className="flex-1">
              <Text className="text-slate-800 font-extrabold text-[14px]">Delete Account</Text>
              <Text className="text-slate-500 font-medium text-[12px] mt-1 leading-[18px]">
                Deletion needs admin approval — your account stays usable until then. Once approved, your
                profile, bookings and wallet stay on file for 30 days, then are permanently erased.
              </Text>
            </View>
          </View>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setDeleteModalVisible(true)}
            className="mt-4 border-[1.5px] border-red-500 rounded-2xl py-3 items-center active:bg-red-50"
          >
            <Text className="text-red-500 font-extrabold text-sm">Request Account Deletion</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <DeleteAccountModal visible={deleteModalVisible} onClose={() => setDeleteModalVisible(false)} />
    </SafeAreaView>
  );
};

export default AccountSettingsScreen;
