import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { getPropertyImage } from './utils/imageUtils';
import apiClient from '../../api/client';
import { useTranslation } from '../../constants/translations';

export default function ApplyInterestScreen({ navigation, route }) {
  const { id } = route.params || {};

  const { properties, user } = useStore(
    useShallow((state) => ({ properties: state.properties, user: state.user }))
  );
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Was `|| properties[0]` — a stale/unmatched id silently fell through to
  // a DIFFERENT property, letting a user submit a rental interest
  // application against the wrong listing with no indication anything was
  // wrong. All hooks below are called unconditionally; the actual
  // not-found guard is after them (Rules of Hooks).
  const property = properties.find((p) => p.id === id || p._id === id) || null;

  const [moveInDate, setMoveInDate] = useState(
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
  );
  // These used to default to fabricated values ('Family', '3 Members',
  // 'Private Job', '₹1,00,000+') — every field already has its own real
  // placeholder text below, so a user who didn't notice and edit these
  // would have that fake profile sent straight to the owner's chat inbox
  // as if it were their real tenancy/income info (see handleSubmit below).
  const [tenancyType, setTenancyType] = useState('');
  const [membersCount, setMembersCount] = useState('');
  const [profession, setProfession] = useState('');
  const [incomeRange, setIncomeRange] = useState('');
  const [message, setMessage] = useState('I am interested in this property. Please contact me.');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!property) {
    return (
      <View style={{ flex: 1 }} className="bg-bg items-center justify-center p-5">
        <Text className="text-base font-bold text-text-primary mb-4">{t('rentalsdetail_unavailable')}</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="px-5 py-2.5 bg-primary rounded-xl"
        >
          <Text className="text-white font-bold">{t('rentalsdetail_go_back')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // No separate "application" backend exists — this lands the interest
  // directly in the owner's existing property chat inbox (the same one
  // "Chat with Owner" on the detail screen uses), instead of going nowhere.
  const handleSubmitInterest = async () => {
    if (isSubmitting) return;

    if (!user) {
      Alert.alert(t('rentalsapply_login_required_title'), t('rentalsapply_login_required_body'));
      return;
    }

    // Agent-posted listings have no real point of contact — ownerId is
    // the agent's own account, and chat (which this whole flow submits
    // into) is disabled server-side for these. RentalsScheduleScreen
    // already avoids offering this path for them, but reach it directly
    // and it would otherwise fail with a generic error after the whole
    // form was filled in.
    if (property.postedByAgent) {
      Alert.alert(t('rentalsamenities_unavailable_title'), t('rentalsamenities_unavailable_body'));
      navigation.goBack();
      return;
    }

    const ownerId = property.ownerId || property.owner?.id || property.owner?._id;
    const myId = user.id || user._id;
    if (!ownerId) {
      Alert.alert(t('rentalsapply_unavailable_title'), t('rentalsapply_unavailable_body'));
      return;
    }
    // Every sibling screen that starts this same property chat
    // (RentalsPropertyDetailScreen, RentalsAmenitiesScreen) already blocks
    // contacting yourself — this was the one path that didn't, and would
    // otherwise only fail with a generic error from the backend after the
    // whole form was filled in.
    if (myId === ownerId) {
      Alert.alert(t('rentalsamenities_invalid_action_title'), t('rentalsamenities_invalid_action_body'));
      return;
    }

    if (!tenancyType.trim() || !membersCount.trim() || !profession.trim() || !incomeRange.trim()) {
      Alert.alert(t('error'), t('rentalsapply_fields_required') || 'Please fill in all your details before submitting.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: chat } = await apiClient.post('/chat/property/start', {
        propertyId: property.id || property._id,
        enquirerId: myId,
        ownerId,
      });
      const chatId = chat?.id || chat?._id;
      if (!chatId) throw new Error('Invalid chat response');

      const applicationSummary =
        `New rental interest submitted:\n` +
        `Move-in: ${moveInDate}\n` +
        `Tenancy: ${tenancyType}, ${membersCount}\n` +
        `Profession: ${profession}, Income: ${incomeRange}\n` +
        (message.trim() ? `\n"${message.trim()}"` : '');

      await apiClient.post('/chat/property/send', {
        chatId,
        senderId: myId,
        text: applicationSummary,
      });

      Alert.alert(
        t('rentalsapply_submitted_title'),
        t('rentalsapply_submitted_body').replace('{title}', property.title).replace('{owner}', property.ownerName || property.owner?.name || t('rentalsapply_default_owner')),
        [
          { text: t('rentalsapply_view_chat'), onPress: () => navigation.replace('RentalsChatRoom', { chatId, property, otherUser: property.owner }) },
          { text: t('rentalsapply_go_home'), onPress: () => navigation.navigate('RentalsHome') },
        ]
      );
    } catch (error) {
      console.error('[Apply] Failed to submit interest:', error?.response?.data || error?.message);
      // Was always the generic "submit failed" string — every other
      // handler in this vertical (RentalsPropertyDetailScreen,
      // RentalsScheduleScreen, RentalsChatRoomScreen) surfaces the real
      // backend message when one exists (e.g. the booking-gate error
      // "Schedule and pay for a visit before contacting the owner"), which
      // never reached the user here.
      Alert.alert(t('error'), error?.response?.data?.message || t('rentalsapply_submit_failed'));
    } finally {
      setIsSubmitting(false);
    }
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
        <Text className="text-lg font-bold text-text-primary">{t('rentalsapply_title')}</Text>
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
              ₹{Number(property.price || 0).toLocaleString()}
              <Text className="text-[10px] font-normal text-text-secondary">{t('rentalsapply_per_month')}</Text>
            </Text>
          </View>
        </View>

        {/* Form Fields */}
        <View className="mb-8 gap-5">
          {/* Move In Date */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">{t('rentalsapply_movein_label')}</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={moveInDate}
                onChangeText={setMoveInDate}
                placeholder={t('rentalsapply_movein_placeholder')}
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="calendar-outline" size={18} color="#6B7280" />
            </View>
          </View>

          {/* Tenancy Type */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">{t('rentalsapply_youare_label')}</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={tenancyType}
                onChangeText={setTenancyType}
                placeholder={t('rentalsapply_youare_placeholder')}
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="chevron-down" size={18} color="#6B7280" />
            </View>
          </View>

          {/* Number of Members */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">{t('rentalsapply_members_label')}</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={membersCount}
                onChangeText={setMembersCount}
                placeholder={t('rentalsapply_members_placeholder')}
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="people-outline" size={18} color="#6B7280" />
            </View>
          </View>

          {/* Profession */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">{t('rentalsapply_profession_label')}</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={profession}
                onChangeText={setProfession}
                placeholder={t('rentalsapply_profession_placeholder')}
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="briefcase-outline" size={18} color="#6B7280" />
            </View>
          </View>

          {/* Monthly Income */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">{t('rentalsapply_income_label')}</Text>
            <View className="flex-row items-center bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <TextInput
                value={incomeRange}
                onChangeText={setIncomeRange}
                placeholder={t('rentalsapply_income_placeholder')}
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-sm text-text-primary"
                style={{ padding: 0 }}
              />
              <Ionicons name="card-outline" size={18} color="#6B7280" />
            </View>
          </View>

          {/* Message to Owner */}
          <View>
            <Text className="text-xs text-text-primary font-bold mb-2">{t('rentalsapply_message_label')}</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder={t('rentalsapply_message_placeholder')}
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
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: 20 + Math.max(insets.bottom, 20) }}
        className="bg-white px-5 pt-3 border-t border-gray-100"
      >
        <TouchableOpacity
          onPress={handleSubmitInterest}
          activeOpacity={0.8}
          disabled={isSubmitting}
          className="bg-primary py-4 rounded-xl items-center justify-center"
          style={{ borderRadius: 12, opacity: isSubmitting ? 0.6 : 1 }}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="text-white font-bold text-base">{t('rentalsapply_submit')}</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
