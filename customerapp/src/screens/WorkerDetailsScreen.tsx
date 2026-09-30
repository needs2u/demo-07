import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import useResponsive from '../lib/useResponsive';

export const WorkerDetailsScreen: React.FC<RootStackScreenProps<'WorkerDetails'>> = ({ route, navigation }) => {
  // Had zero tablet handling — content stretched full-bleed edge to edge on
  // a tablet, with a fixed-size avatar and overly wide body text.
  const { isTablet, layout } = useResponsive();
  const { workerId, formRequirements } = route.params;
  const { selectedWorker, cart } = useStore(
    useShallow((state) => ({
      selectedWorker: state.selectedWorker,
      cart: state.cart,
    }))
  );
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const worker = selectedWorker;

  if (!worker) {
    return (
      <SafeAreaView className="flex-1 bg-white justify-center items-center">
        <Text className="text-slate-500 font-bold">{t('worker_profile_not_found')}</Text>
        <TouchableOpacity 
          className="mt-4 bg-[#083281] px-6 py-3 rounded-2xl shadow-md active:scale-95"
          onPress={() => navigation.goBack()}
        >
          <Text className="text-white font-bold">{t('back')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const handleBookNow = () => {
    navigation.navigate('Booking', { workerId: worker.id, formRequirements });
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      
      {/* Header Bar */}
      <View className="px-5 py-4 flex-row items-center justify-between border-b border-slate-100/80 bg-white" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <TouchableOpacity 
          className="bg-slate-50 p-2.5 rounded-full border border-slate-100 active:scale-95"
          onPress={() => navigation.goBack()}
        >
          <LucideIcon name="ArrowLeft" size={18} color="#1e293b" />
        </TouchableOpacity>
        <Text className="text-slate-800 font-extrabold text-lg">{t('worker_profile')}</Text>
        
        <View className="flex-row items-center space-x-2">
          <TouchableOpacity className="bg-slate-50 p-2.5 rounded-full border border-slate-100 active:scale-95">
            <LucideIcon name="Share2" size={18} color="#1e293b" />
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={() => navigation.navigate('Cart')}
            className="p-2.5 rounded-full relative active:scale-95"
            style={{ backgroundColor: '#1D4ED8' }}
          >
            <LucideIcon name="ShoppingCart" size={18} color="#FFFFFF" />
            {cart.length > 0 && (
              <View className="absolute -top-1 -right-1 bg-[#083281] w-5 h-5 rounded-full items-center justify-center border-2 border-white">
                <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="flex-1 px-5 pt-6 pb-28" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        {/* Centered Profile Header Card */}
        <View className="items-center mb-6">
          {worker.avatar && worker.avatar.startsWith('http') ? (
            <Image
              source={{ uri: worker.avatar }}
              className="w-24 h-24 rounded-[32px] border-4 border-slate-50 shadow-md bg-slate-100"
              cachePolicy="memory-disk"
            />
          ) : (
            <View className="w-24 h-24 rounded-[32px] border-4 border-slate-50 shadow-md bg-primary-50 items-center justify-center">
              <Text className="text-4xl">{worker.avatar || '👨‍🔧'}</Text>
            </View>
          )}
          <Text className="text-slate-800 font-extrabold text-2xl mt-4">
            {worker.name}
          </Text>
          <Text className="text-[#083281] font-bold text-sm mt-1">
            {t(worker.profession)}
          </Text>

          {/* Rating & Distance */}
          <View className="flex-row items-center justify-center mt-3.5 space-x-3">
            <View className="flex-row items-center bg-amber-50 px-3.5 py-1.5 rounded-full border border-amber-100">
              <LucideIcon name="Star" size={13} color="#f59e0b" fill="#f59e0b" className="mr-1.5" />
              <Text className="text-amber-800 text-xs font-bold">{Number(worker.rating || 0).toFixed(1)}</Text>
              <Text className="text-amber-600 text-xxs font-bold ml-1">({worker.reviewsCount} {t('reviews')})</Text>
            </View>

            <View className="flex-row items-center bg-slate-50 px-3.5 py-1.5 rounded-full border border-slate-200/60">
              <LucideIcon name="MapPin" size={12} color="#475569" className="mr-1.5" />
              <Text className="text-slate-600 text-xs font-semibold">{worker.distance}</Text>
            </View>
          </View>
        </View>

        {/* 3-Column Highlights Stats Card */}
        <View className="bg-slate-50 rounded-[24px] p-4.5 border border-slate-100 flex-row justify-around mb-6 shadow-sm shadow-slate-100">
          {/* Stats 1 */}
          <View className="items-center flex-1 border-r border-slate-200/80">
            <Text className="text-slate-400 text-[10px] font-extrabold uppercase tracking-wider">{t('experience')}</Text>
            <Text className="text-slate-800 text-sm font-extrabold mt-1">{worker.experienceYears} {t('years')}</Text>
          </View>

          {/* Stats 2 */}
          <View className="items-center flex-1 border-r border-slate-200/80">
            <Text className="text-slate-400 text-[10px] font-extrabold uppercase tracking-wider">{t('jobs_done')}</Text>
            <Text className="text-slate-800 text-sm font-extrabold mt-1">{worker.jobsCompleted}</Text>
          </View>

          {/* Stats 3 */}
          <View className="items-center flex-1">
            <Text className="text-slate-400 text-[10px] font-extrabold uppercase tracking-wider">{t('member_since')}</Text>
            <Text className="text-slate-800 text-sm font-extrabold mt-1">{worker.memberSince}</Text>
          </View>
        </View>

        {/* About Section */}
        <View className="mb-6">
          <Text className="text-slate-800 text-base font-extrabold mb-2.5">{t('about')}</Text>
          <Text className="text-slate-500 font-medium text-sm leading-6">
            {worker.about}
          </Text>
        </View>

        {/* Skills Section */}
        <View className="mb-10">
          <Text className="text-slate-800 text-base font-extrabold mb-3.5">{t('skills')}</Text>
          <View className="flex-row flex-wrap">
            {(worker.skills || []).map((skill, index) => (
              <View 
                key={index}
                className="bg-primary-50/40 px-3.5 py-2 rounded-2xl mr-2.5 mb-2.5 border border-[#083281]/50"
              >
                <Text className="text-[#083281] text-xs font-bold">{t(skill) || skill}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Sheet */}
      <View
        className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-100 px-6 pt-4 flex-row justify-between items-center"
        style={[styles.bottomBar, { paddingBottom: 16 + Math.max(insets.bottom, 20) }]}
      >
        <View>
          <Text className="text-slate-400 text-xs font-semibold">{t('pricing')}</Text>
          <View className="flex-row items-baseline mt-0.5">
            <Text className="text-slate-800 font-extrabold text-2xl">₹{Number(worker.pricePerDay || 0).toFixed(0)}</Text>
            <Text className="text-slate-400 font-bold text-sm ml-1">/ {t('day')}</Text>
          </View>
        </View>

        <TouchableOpacity 
          className="bg-[#083281] py-3.5 px-8 rounded-2xl shadow-md shadow-indigo-100 active:bg-[#062a5c] flex-1 ml-6 items-center active:scale-[0.98]"
          style={styles.bookNowBtn}
          onPress={handleBookNow}
        >
          <Text className="text-white font-extrabold text-base">{t('book_now')}</Text>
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
  bookNowBtn: {
    backgroundColor: '#083281',
  }
});

export default WorkerDetailsScreen;
