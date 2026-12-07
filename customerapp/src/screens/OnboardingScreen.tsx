import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching,
// consistent with the rest of the app's image usage.
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { RootStackScreenProps } from '../navigation/types';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';

// How long each slide stays before moving to the next one.
const SLIDE_MS = 3000;
// Longer than a slide's scroll animation takes.
const SETTLE_MS = 650;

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

// The welcome slides: they move on by themselves (and can be swiped), with
// one button that opens Create Account.
//
// A carousel that keeps going forward: the list is [copy of 3, 1, 2, 3,
// copy of 1]. After slide 3 it scrolls on to the copy of 1, then jumps
// (without animation, so it can't be seen) to the real slide 1. Swiping back
// from slide 1 works the same way with the copy of 3.
export const OnboardingScreen: React.FC<
  RootStackScreenProps<'Onboarding'>
> = ({ navigation }) => {
  const { width: screenWidth, layout, isTablet } = useResponsive();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const listRef = useRef<FlatList>(null);
  // Position in the list with the copies (1 = slide 1 … 3 = slide 3).
  const [position, setPosition] = useState(1);
  const positionRef = useRef(1);
  // Width of one slide: the space the slides get on screen.
  const [slideWidth, setSlideWidth] = useState(0);
  // The slides stop moving while the user's finger is on them.
  const [dragging, setDragging] = useState(false);

  const slides = [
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

  const count = slides.length;
  const looped = [
    { ...slides[count - 1], key: 'copy-last' },
    ...slides.map((slide) => ({ ...slide, key: String(slide.id) })),
    { ...slides[0], key: 'copy-first' },
  ];
  // The real slide (0-based) for a position, for the dots.
  const currentSlideIndex = (position - 1 + count) % count;

  const moveTo = (next: number, animated: boolean) => {
    positionRef.current = next;
    setPosition(next);
    listRef.current?.scrollToOffset({ offset: next * slideWidth, animated });
  };

  // On a copy: jump to the real slide it copies.
  const settle = (at: number) => {
    if (at >= count + 1) moveTo(1, false);
    else if (at <= 0) moveTo(count, false);
    else if (at !== positionRef.current) {
      positionRef.current = at;
      setPosition(at);
    }
  };

  // Move to the next slide every few seconds. Starts again from now
  // whenever the slide changes (also by swiping).
  useEffect(() => {
    if (!isFocused || dragging || slideWidth <= 0) return;
    // On a copy: once the scroll there has finished, jump to the real
    // slide (not every phone reports the end of a scroll the app started).
    const onCopy = position > count || position < 1;
    const timer = onCopy
      ? setTimeout(() => settle(positionRef.current), SETTLE_MS)
      : setTimeout(() => moveTo(positionRef.current + 1, true), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [position, isFocused, dragging, slideWidth, count]);

  const onLayout = (e: LayoutChangeEvent) => {
    const width = Math.round(e.nativeEvent.layout.width);
    if (width > 0 && width !== slideWidth) {
      setSlideWidth(width);
      // Keep showing the same slide after a size change (rotation).
      requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: positionRef.current * width, animated: false }));
    }
  };

  // Where a scroll (a swipe, or the app's own) came to rest.
  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (slideWidth <= 0) return;
    settle(Math.round(e.nativeEvent.contentOffset.x / slideWidth));
  };

  const imageWidth = isTablet ? layout.maxContentWidth : screenWidth;

  return (
    <SafeAreaView className="flex-1 bg-white justify-between py-8">
      <StatusBar style="dark" />

      {/* Slides */}
      <View className="flex-1 my-6 w-full justify-center" onLayout={onLayout}>
        {slideWidth > 0 && (
          <FlatList
            ref={listRef}
            data={looped}
            keyExtractor={(slide) => slide.key}
            initialScrollIndex={1}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            bounces={false}
            getItemLayout={(_, index) => ({ length: slideWidth, offset: slideWidth * index, index })}
            onScrollBeginDrag={() => setDragging(true)}
            onScrollEndDrag={() => setDragging(false)}
            onMomentumScrollEnd={onScrollEnd}
            renderItem={({ item }) => (
              <View style={{ width: slideWidth }} className="items-center justify-center px-6">
                {/* Main Onboarding Image */}
                <View style={[styles.imageFrame, { width: isTablet ? layout.maxContentWidth : '100%', alignSelf: 'center', height: Math.min(320, imageWidth * 0.75) }]}>
                  <Image
                    source={item.image}
                    style={styles.mainImage}
                    contentFit="cover"
                  />
                </View>

                {/* Title and Description */}
                <View className="mt-10 px-4">
                  <Text className="text-2xl font-extrabold text-slate-800 text-center leading-9">
                    {item.title}
                  </Text>

                  <Text className="text-slate-500 font-medium text-center text-sm mt-3 px-6 leading-6">
                    {item.description}
                  </Text>
                </View>
              </View>
            )}
          />
        )}
      </View>

      {/* Footer — explicit insets.bottom on top of SafeAreaView's own: on
          some Android devices the safe-area library under-reports the
          gesture-nav inset, which put the button under the gesture bar. */}
      <View className="w-full items-center mb-4 px-6" style={{ paddingBottom: Math.max(insets.bottom, 20) }}>
        {/* Which slide is showing */}
        <View className="flex-row">
          {slides.map((slide, index) => (
            <View
              key={slide.id}
              className={`h-2.5 rounded-full mx-1 ${
                index === currentSlideIndex ? 'w-6' : 'w-2.5'
              }`}
              style={
                index === currentSlideIndex
                  ? styles.activeDot
                  : styles.inactiveDot
              }
            />
          ))}
        </View>

        {/* The one button: Create Account */}
        <TouchableOpacity
          className="w-full bg-primary-brand py-4 rounded-xl items-center shadow-md active:bg-primary-700 mt-6"
          style={styles.nextBtn}
          onPress={() => navigation.navigate('Register')}
        >
          <Text className="text-white font-bold text-lg">
            {t('create_account')}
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
