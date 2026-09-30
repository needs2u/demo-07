import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching,
// consistent with the rest of the app's image usage.
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';

interface Slide {
  id: number;
  title: string;
  description: string;
  image: any;
  color: string;
  bgClass: string;
}

const SLIDES_TEMPLATES = [
  {
    id: 1,
    image: require('../../assets/1.jpeg'),
    color: '#063970',
    bgClass: 'bg-primary-50',
  },
  {
    id: 2,
    image: require('../../assets/2.jpeg'),
    color: '#2CA01C',
    bgClass: 'bg-[#eaf5e8]',
  },
  {
    id: 3,
    image: require('../../assets/2.jpeg'),
    color: '#f59e0b',
    bgClass: 'bg-amber-50',
  },
];

export const OnboardingScreen: React.FC<
  RootStackScreenProps<'Onboarding'>
> = ({ navigation }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);

  const translatedSlides = [
    {
      ...SLIDES_TEMPLATES[0],
      title: t('onboarding_1_title'),
      description: t('onboarding_1_desc'),
    },
    {
      ...SLIDES_TEMPLATES[1],
      title: t('onboarding_2_title'),
      description: t('onboarding_2_desc'),
    },
    {
      ...SLIDES_TEMPLATES[2],
      title: t('onboarding_3_title'),
      description: t('onboarding_3_desc'),
    },
  ];

  const currentSlide = translatedSlides[currentSlideIndex];

  const handleNext = () => {
    if (currentSlideIndex < translatedSlides.length - 1) {
      setCurrentSlideIndex(currentSlideIndex + 1);
    } else {
      navigation.navigate('Register');
    }
  };

  const handleSkip = () => {
    navigation.navigate('Register');
  };

  return (
    <SafeAreaView className="flex-1 bg-white justify-between px-6 py-8">
      <StatusBar style="dark" />

      {/* Top Header Row */}
      <View className="flex-row justify-between items-center w-full">
        {currentSlideIndex > 0 ? (
          <TouchableOpacity
            onPress={() =>
              setCurrentSlideIndex(currentSlideIndex - 1)
            }
          >
            <Text className="text-slate-400 font-semibold">
              {t('back')}
            </Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}

        <TouchableOpacity onPress={handleSkip}>
          <Text className="text-primary-brand font-bold text-base">
            {t('skip')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Slide Content */}
      <View className="items-center justify-center flex-1 my-6 w-full">
        {/* Main Onboarding Image */}
        <View style={[styles.imageFrame, { width: isTablet ? layout.maxContentWidth : '100%', alignSelf: 'center', height: Math.min(320, (isTablet ? layout.maxContentWidth : screenWidth) * 0.75) }]}>
          <Image
            source={currentSlide.image}
            style={styles.mainImage}
            contentFit="cover"
          />
        </View>

        {/* Title and Description */}
        <View className="mt-10 px-4">
          <Text className="text-2xl font-extrabold text-slate-800 text-center leading-9">
            {currentSlide.title}
          </Text>

          <Text className="text-slate-500 font-medium text-center text-sm mt-3 px-6 leading-6">
            {currentSlide.description}
          </Text>
        </View>
      </View>

      {/* Footer controls — explicit insets.bottom on top of SafeAreaView's
          own (same reasoning as SplashScreen.tsx's identical fix: on some
          Android devices, the safe-area library under-reports the
          gesture-nav inset, and this screen previously had no explicit
          fallback at all, so the Get Started/Next button rendered under
          the gesture bar on those devices). */}
      <View className="w-full items-center mb-4 space-y-6" style={{ paddingBottom: Math.max(insets.bottom, 20) }}>
        {/* Pagination Dots */}
        <View className="flex-row space-x-2">
          {translatedSlides.map((slide, index) => (
            <View
              key={slide.id}
              className={`h-2.5 rounded-full transition-all duration-300 ${
                index === currentSlideIndex
                  ? 'w-6 bg-primary-brand'
                  : 'w-2.5 bg-slate-200'
              }`}
              style={
                index === currentSlideIndex
                  ? styles.activeDot
                  : styles.inactiveDot
              }
            />
          ))}
        </View>

        {/* Next/Get Started Button */}
        <TouchableOpacity
          className="w-full bg-primary-brand py-4 rounded-xl items-center shadow-md active:bg-primary-700 mt-6"
          style={styles.nextBtn}
          onPress={handleNext}
        >
          <Text className="text-white font-bold text-lg">
            {currentSlideIndex === translatedSlides.length - 1
              ? t('get_started')
              : t('next')}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  imageFrame: {
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#f8fafc',
  },
  mainImage: {
    width: '100%',
    height: '100%',
  },

  activeDot: {
    backgroundColor: '#063970',
  },

  inactiveDot: {
    backgroundColor: '#cbd5e1',
  },

  nextBtn: {
    backgroundColor: '#063970',
  },
});

export default OnboardingScreen;












