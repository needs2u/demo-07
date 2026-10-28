import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';

import { useResponsive } from '../lib/useResponsive';

type ExploreWorkItem = {
  id: string;
  title: string;
  subtitle: string;
  source: number;
  // The service this video opens, by the name admin gave it, and the
  // category it is in (several services can share a word like "electrical").
  service: string;
  categoryId: string;
};

const EXPLORE_WORK_ITEMS: ExploreWorkItem[] = [
  {
    id: 'kitchen-meal-prep',
    title: 'Kitchen & Meal Prep',
    subtitle: 'Expert home cooks & hygienic prep',
    source: require('../../assets/videos/Man_chopping_red_bell_pepper_202608241936.mp4'),
    service: 'Food Preparation',
    categoryId: 'house-workers',
  },
  {
    id: 'sweeping-mopping',
    title: 'Sweeping & Mopping',
    subtitle: 'Dust-free deep floor sanitization',
    source: require('../../assets/videos/sweeping_mopping.mp4'),
    service: 'Sweeping & Mopping',
    categoryId: 'house-workers',
  },
  {
    id: 'car-wash',
    title: 'Car Wash & Detailing',
    subtitle: 'Pressure-washed, showroom shine',
    source: require('../../assets/videos/Man_washing_car_with_pressure_202608241941.mp4'),
    service: 'Car Cleaning',
    categoryId: 'house-workers',
  },
  {
    id: 'electrical-repair',
    title: 'Electrical Repairs',
    subtitle: 'Certified technicians, safe fixes',
    source: require('../../assets/videos/Technician_repairing_ceiling_fan_202608241928.mp4'),
    service: 'Electrician Services',
    categoryId: 'skilled-professionals',
  },
  {
    id: 'utensil-cleaning',
    title: 'Kitchen & Utensil Cleaning',
    subtitle: 'Spotless, hygienic dishware',
    source: require('../../assets/videos/Woman_cleaning_utensils_202608241922.mp4'),
    service: 'Utensil Cleaning',
    categoryId: 'house-workers',
  },
];

const ExploreWorkCard = ({
  item,
  width,
  height,
  borderRadius,
  onPress,
}: {
  item: ExploreWorkItem;
  width: number;
  height: number;
  borderRadius: number;
  onPress: () => void;
}) => {
  // Always silent and looping, like a moving picture: there is no sound
  // control and no fullscreen. Tapping the card opens the service it shows.
  // volume = 0 alongside muted = true: expo-video's `muted` flag can take
  // effect a beat after playback starts on some Android devices, and several
  // of these clips carry a music track. Volume 0 is silent from the first frame.
  const player = useVideoPlayer(item.source, (p) => {
    p.loop = true;
    p.muted = true;
    p.volume = 0;
    p.play();
  });

  return (
    <View style={{ width, height, borderRadius, overflow: 'hidden', backgroundColor: '#0f172a' }}>
      <VideoView
        player={player}
        style={{ width: '100%', height: '100%' }}
        contentFit="cover"
        nativeControls={false}
        // Android defaults to SurfaceView, which composites in its own
        // native layer outside the normal view hierarchy — expo-video's
        // own docs call out that this causes exactly this symptom with
        // multiple/overlapping video views (each card's video bleeding
        // into the next one in this horizontally-scrolling row). TextureView
        // renders through the normal hierarchy instead, so each card's
        // `overflow: hidden` actually clips its own video correctly.
        surfaceType="textureView"
      />

      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.75)']}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' }}
        pointerEvents="none"
      />

      {/* The whole card is the button. */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Open ${item.title}`}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />

      <View style={{ position: 'absolute', left: 14, right: 14, bottom: 14 }} pointerEvents="none">
        <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 16 }} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontWeight: '600', fontSize: 12, marginTop: 2 }} numberOfLines={1}>
          {item.subtitle}
        </Text>
      </View>
    </View>
  );
};

// Stand-in for a card whose video is not on screen: same frame and caption,
// no player behind it.
const ExploreWorkPlaceholder = ({
  item,
  width,
  height,
  borderRadius,
}: {
  item: ExploreWorkItem;
  width: number;
  height: number;
  borderRadius: number;
}) => (
  <View style={{ width, height, borderRadius, overflow: 'hidden', backgroundColor: '#0f172a', alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ position: 'absolute', left: 14, right: 14, bottom: 14 }} pointerEvents="none">
      <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 16 }} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={{ color: 'rgba(255,255,255,0.85)', fontWeight: '600', fontSize: 12, marginTop: 2 }} numberOfLines={1}>
        {item.subtitle}
      </Text>
    </View>
  </View>
);

const CARD_GAP = 12;
const ROW_PADDING = 20;

export const ExploreOurWorkSection = ({ onOpen }: { onOpen?: (target: { service: string; categoryId: string }) => void }) => {
  const { isTablet } = useResponsive();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const cardWidth = isTablet ? 220 : 190;
  const cardHeight = Math.round(cardWidth * 1.35);
  const borderRadius = 20;

  // A video player (and its decoder) exists only for cards actually on
  // screen. All six used to be created and left looping the moment Home
  // mounted — including while this section was scrolled out of view or
  // another screen was open — which is a lot of memory to hold on low-RAM
  // Android phones (see the OutOfMemoryError crashes in Crashlytics).
  const isFocused = useIsFocused();
  const sectionRef = useRef<any>(null);
  const [inViewport, setInViewport] = useState(false);
  const [scrollX, setScrollX] = useState(0);

  useEffect(() => {
    if (!isFocused) {
      setInViewport(false);
      return;
    }
    // Home's own ScrollView is outside this component, so the section checks
    // where it sits in the window rather than listening to that scroll.
    const check = () => {
      sectionRef.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
        setInViewport(h > 0 && y < windowHeight && y + h > 0);
      });
    };
    check();
    const id = setInterval(check, 400);
    return () => clearInterval(id);
  }, [isFocused, windowHeight]);

  const isCardOnScreen = (index: number) => {
    const left = ROW_PADDING + index * (cardWidth + CARD_GAP) - scrollX;
    return left < windowWidth && left + cardWidth > 0;
  };

  return (
    <View className="mb-6" ref={sectionRef} collapsable={false}>
      <Text className="text-slate-900 text-xl font-extrabold px-1">Explore Our Work</Text>
      <Text className="text-slate-500 text-sm font-medium px-1 mb-4 mt-1">
        Thoughtful curations of our finest experiences
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="-mx-5 px-5"
        onScroll={(e) => setScrollX(e.nativeEvent.contentOffset.x)}
        scrollEventThrottle={120}
      >
        {EXPLORE_WORK_ITEMS.map((item, index) => (
          <View key={item.id} className="mr-3">
            {inViewport && isCardOnScreen(index) ? (
              <ExploreWorkCard item={item} width={cardWidth} height={cardHeight} borderRadius={borderRadius} onPress={() => onOpen?.({ service: item.service, categoryId: item.categoryId })} />
            ) : (
              <ExploreWorkPlaceholder item={item} width={cardWidth} height={cardHeight} borderRadius={borderRadius} />
            )}
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

export default ExploreOurWorkSection;
