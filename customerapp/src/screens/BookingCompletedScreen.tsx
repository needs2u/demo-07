import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { BackButton } from '../components/BackButton';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';
import { bookingAdvance } from '../lib/advancePayment';
import { paymentChargeLabel } from '../lib/paymentCharges';
import { TaxesAndFees, taxAndFeeLines } from '../components/TaxesAndFees';

export const BookingCompletedScreen: React.FC<RootStackScreenProps<'BookingCompleted'>> = ({ route, navigation }) => {
  const { isTablet, layout } = useResponsive();
  const { bookingId } = route.params;
  const { bookings, completeBooking } = useStore(
    useShallow((state) => ({
      bookings: state.bookings,
      completeBooking: state.completeBooking,
    }))
  );
  const { t } = useTranslation();

  const booking = bookings.find((b) => b.id === bookingId);

  // Feedback states
  const [rating, setRating] = useState<number>(5);
  const [reviewText, setReviewText] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const goBack = () =>
    navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main', { screen: 'HomeTab' });

  if (!booking) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="px-5 py-4">
          <BackButton onPress={goBack} style={{ alignSelf: 'flex-start' }} />
        </View>
        <View className="flex-1 justify-center items-center">
          <Text className="text-slate-500 font-bold">{t('booking_details_not_found')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Cash on Delivery with an advance paid online while booking.
  const { advance, afterService } = bookingAdvance(booking);

  const handleFinishFlow = async (targetScreen: 'Home' | 'Bookings') => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      // Save feedback to backend and Zustand store — only navigate away
      // once this has actually succeeded. It used to navigate
      // unconditionally, so a failed submission looked identical to a
      // successful one and the rating/review silently never saved.
      await completeBooking(booking.id, rating, reviewText);

      if (targetScreen === 'Home') {
        navigation.navigate('Main', { screen: 'HomeTab' });
      } else {
        navigation.navigate('Bookings');
      }
    } catch (err: any) {
      setIsSubmitting(false);
      Alert.alert(
        'Error',
        err?.response?.data?.message || 'Could not submit your rating. Please check your connection and try again.'
      );
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <View className="px-5 pt-3" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <BackButton onPress={goBack} style={{ alignSelf: 'flex-start' }} />
      </View>

      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1 px-5 pt-6 pb-12"
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
        enableOnAndroid
        keyboardShouldPersistTaps="handled"
        extraScrollHeight={20}
      >
        {/* Success Icon & Card */}
        <View className="bg-white rounded-[28px] p-6 border border-slate-100/80 shadow-sm items-center mb-6">
          <View className="bg-[#eaf5e8] p-4 rounded-full border border-[#2CA01C]/80 mb-4">
            <LucideIcon name="CheckCircle" size={48} color="#2CA01C" />
          </View>
          <Text className="text-slate-800 text-xl font-extrabold">{t('booking_completed')}</Text>
          <Text className="text-slate-400 text-xs font-semibold mt-1">
            {booking.date} at {booking.time}
          </Text>
        </View>

        {/* Assigned Partner Profile Card */}
        <View className="bg-white rounded-[24px] p-4.5 border border-slate-100 shadow-sm mb-6 flex-row items-center justify-between">
          <View className="flex-row items-center flex-1 mr-4">
            {booking.worker?.avatar && booking.worker.avatar.startsWith('http') ? (
              <Image 
                source={{ uri: booking.worker.avatar }} 
                className="w-12 h-12 rounded-[14px] bg-slate-100 border border-slate-100 mr-3" 
              />
            ) : (
              <View className="w-12 h-12 rounded-[14px] bg-primary-50 border border-[#083281] mr-3 items-center justify-center">
                <Text className="text-xl">{booking.worker?.avatar || '👨‍🔧'}</Text>
              </View>
            )}
            <View className="flex-1">
              <Text className="text-slate-800 font-extrabold text-base" numberOfLines={1}>
                {booking.worker?.name || 'Partner'}
              </Text>
              <Text className="text-slate-400 text-xs font-bold mt-0.5">
                {t(booking.worker?.profession || '') || booking.worker?.profession || 'Service Partner'}
              </Text>
            </View>
          </View>
          {booking.worker?.distance && (
            <View className="bg-primary-50 px-3 py-1 rounded-full border border-[#083281]/40">
              <Text className="text-[#083281] text-xxs font-bold uppercase tracking-wider">
                {booking.worker.distance}
              </Text>
            </View>
          )}
        </View>

        {/* Invoice Payment Details Card */}
        <View className="bg-white rounded-[28px] p-5 border border-slate-100 shadow-sm space-y-4 mb-6">
          <Text className="text-slate-800 font-extrabold text-base mb-1">{t('payment_details')}</Text>
          
          <View className="flex-row justify-between items-center pb-1">
            <Text className="text-slate-400 text-sm font-semibold">{t('amount_paid')}</Text>
            <Text className="text-slate-800 font-extrabold text-base">₹{Number(booking.amount || 0).toFixed(2)}</Text>
          </View>

          <View className="flex-row justify-between items-center border-b border-slate-50 pb-3 mt-1">
            <Text className="text-slate-400 text-xs font-semibold">Service Cost (Base Price)</Text>
            <Text className="text-slate-500 font-semibold text-xs">₹{Number(booking.baseAmount || booking.amount || 0).toFixed(2)}</Text>
          </View>

          {/* Every charge behind the amount paid, so the lines add up to it:
              GST and fees as one line that opens into its breakup, then the rest. */}
          {booking.baseAmount ? (
            <TaxesAndFees
              lines={taxAndFeeLines({ gst: booking.gstAmount, convenience: booking.convenienceFee, platform: booking.platformFee, insurance: booking.insuranceFee })}
              style={{ marginTop: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#f8fafc' }}
              labelStyle={{ color: '#94a3b8' }}
              valueStyle={{ fontWeight: '600', color: '#64748b' }}
            />
          ) : null}
          {booking.baseAmount ? ([
            ['Visitation Charges', booking.visitationFee, ''],
            ['Priority Tip', booking.priorityFee, ''],
            ['Cash on Delivery Fee', booking.codFee, ''],
            [paymentChargeLabel(booking.paymentMethod), booking.paymentFee, ''],
            ['Coupon Discount', booking.discountAmount, '-'],
            ['Reward Coins Discount', booking.coinsUsed, '-'],
            ['Wallet Offer', booking.walletDiscount, '-'],
          ] as [string, number, string][]).filter(([, value]) => Number(value) > 0).map(([label, value, sign]) => (
            <View key={label} className="flex-row justify-between items-center border-b border-slate-50 pb-3 mt-3">
              <Text className="text-slate-400 text-xs font-semibold">{label}</Text>
              <Text className="text-slate-500 font-semibold text-xs">{sign}₹{Number(value).toFixed(2)}</Text>
            </View>
          )) : null}
          {/* Cash on Delivery with an advance: how the amount was paid. */}
          {advance > 0 && ([
            ['Advance paid online', advance],
            ['Paid in cash after the service', afterService],
          ] as [string, number][]).map(([label, value]) => (
            <View key={label} className="flex-row justify-between items-center border-b border-slate-50 pb-3 mt-3">
              <Text className="text-slate-400 text-xs font-semibold">{label}</Text>
              <Text className="text-slate-500 font-semibold text-xs">₹{Number(value).toFixed(2)}</Text>
            </View>
          ))}
        </View>

        {/* Interactive Feedback Review Form */}
        <View className="bg-white rounded-[28px] p-5 border border-slate-100 shadow-sm items-center mb-10">
          <Text className="text-slate-800 font-extrabold text-base mb-1 text-center">
            {t('experience_question')}
          </Text>
          <Text className="text-slate-400 text-xxs font-bold uppercase tracking-wider text-center mt-0.5 mb-4">
            {t('rate_worker')} {booking.worker?.name || 'Partner'}
          </Text>

          {/* Stars selector row */}
          <View className="flex-row space-x-3 mb-6 items-center justify-center py-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity 
                key={star}
                onPress={() => setRating(star)}
                hitSlop={{ top: 20, bottom: 20, left: 10, right: 10 }}
                className="p-1 active:scale-90 transition-all"
              >
                <LucideIcon 
                  name="Star" 
                  size={40} 
                  color={star <= rating ? '#f59e0b' : '#e2e8f0'} 
                  fill={star <= rating ? '#f59e0b' : 'transparent'} 
                />
              </TouchableOpacity>
            ))}
          </View>

          {/* Custom text review input */}
          <View className="w-full">
            <TextInput
              placeholder={t('add_review_placeholder')}
              placeholderTextColor="#94a3b8"
              value={reviewText}
              onChangeText={setReviewText}
              multiline
              numberOfLines={3}
              className="w-full border border-slate-200/80 bg-white/50 rounded-2xl px-4 py-3 text-slate-700 font-medium text-sm text-left leading-5"
              style={{ minHeight: 80 }}
            />
          </View>
        </View>
      </KeyboardAwareScrollView>

      {/* Done & View Booking CTAs Sticky Bottom */}
      <View 
        className="bg-white border-t border-slate-100 px-6 py-4 space-y-3"
        style={styles.bottomBar}
      >
        <TouchableOpacity
          className="w-full bg-[#083281] py-4 rounded-2xl items-center shadow-md shadow-indigo-100 active:bg-[#062a5c] active:scale-[0.98]"
          style={[styles.doneBtn, isSubmitting && { opacity: 0.7 }]}
          disabled={isSubmitting}
          onPress={() => handleFinishFlow('Home')}
        >
          {isSubmitting ? <ActivityIndicator color="#FFFFFF" /> : (
            <Text className="text-white font-extrabold text-base">{t('done')}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          className="w-full bg-white border border-slate-200/80 py-3.5 rounded-2xl items-center active:bg-slate-100 active:scale-[0.98]"
          style={isSubmitting ? { opacity: 0.7 } : undefined}
          disabled={isSubmitting}
          onPress={() => handleFinishFlow('Bookings')}
        >
          <Text className="text-slate-700 font-semibold text-base">{t('view_booking')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  bottomBar: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 8,
  },
  doneBtn: {
    backgroundColor: '#083281',
  }
});

export default BookingCompletedScreen;
