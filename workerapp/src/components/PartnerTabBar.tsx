import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Easing, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from '../constants/translations';
import { HomeIcon, BriefcaseIcon, WalletIcon, UserIcon } from './CustomIcons';

// Matches the customer app's CustomTabBar (AppNavigator.tsx) exactly: a
// tinted bar with a white pill sliding WITHIN the bar itself (not a circle
// floating above it) behind whichever tab is active — icon + label always
// render inline, just recolored when focused, with the pill as background.
// Ported using React Native's built-in Animated API instead of Reanimated
// (not installed here, and adding it means wiring up its babel plugin too)
// — the visual result is the same, just driven by the older animation API.

type MainScreen = 'Dashboard' | 'Jobs' | 'Wallet' | 'Notifications' | 'Profile';

const TABS: { id: MainScreen; labelKey: string; Icon: React.FC<{ color?: string; size?: number }> }[] = [
  { id: 'Dashboard', labelKey: 'tab_home', Icon: HomeIcon },
  { id: 'Jobs', labelKey: 'tab_jobs', Icon: BriefcaseIcon },
  { id: 'Wallet', labelKey: 'tab_wallet', Icon: WalletIcon },
  { id: 'Profile', labelKey: 'tab_profile', Icon: UserIcon },
];

const SCREENS_WITH_TAB_BAR = ['Dashboard', 'Jobs', 'Wallet', 'Earnings', 'Notifications', 'Profile', 'Support', 'Vehicles'];

const TAB_HEIGHT = 62;
const PILL_MARGIN = 14;
const PILL_HEIGHT = 50;
const PILL_BORDER_RADIUS = 25;
const PILL_TOP = 7;

interface Props {
  activeScreen: string;
  onNavigate: (screen: MainScreen) => void;
}

export const PartnerTabBar: React.FC<Props> = ({ activeScreen, onNavigate }) => {
  const { width: barWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const tabWidth = barWidth / TABS.length;
  const activeIndex = TABS.findIndex(
    (tab) =>
      tab.id === activeScreen ||
      (tab.id === 'Wallet' && activeScreen === 'Earnings') ||
      (tab.id === 'Profile' && activeScreen === 'Vehicles')
  );
  const isMainTabActive = activeIndex !== -1;

  // notchX holds the pill's final (already-centered within its tab slot)
  // left position, so the render below only ever needs `translateX: notchX`
  // — no per-frame arithmetic against a possibly-stale tabWidth.
  const notchX = useRef(new Animated.Value(isMainTabActive ? activeIndex * tabWidth + PILL_MARGIN / 2 : 0)).current;
  const wasMainTabActiveRef = useRef(isMainTabActive);
  const lastTabWidthRef = useRef(tabWidth);

  useEffect(() => {
    if (!isMainTabActive) {
      wasMainTabActiveRef.current = isMainTabActive;
      return;
    }
    const target = activeIndex * tabWidth + PILL_MARGIN / 2;
    const widthJustSettled = lastTabWidthRef.current !== tabWidth;
    if (wasMainTabActiveRef.current && !widthJustSettled) {
      Animated.timing(notchX, {
        toValue: target,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else {
      notchX.setValue(target);
    }
    wasMainTabActiveRef.current = isMainTabActive;
    lastTabWidthRef.current = tabWidth;
  }, [activeIndex, tabWidth, isMainTabActive, notchX]);

  if (!SCREENS_WITH_TAB_BAR.includes(activeScreen)) return null;

  const totalBarHeight = TAB_HEIGHT + insets.bottom;
  const pillWidth = tabWidth - PILL_MARGIN;

  // Matches customerapp's CustomTabBar (AppNavigator.tsx) fixed theme colors,
  // so both apps' bottom bars read as the same design language.
  const containerBg = '#DBEAFE';
  const activeTabColor = '#1D4ED8';
  const inactiveTabColor = '#64748B';

  return (
    <View style={[styles.container, { height: totalBarHeight }]}>
      <View style={[styles.barBackground, { height: totalBarHeight, backgroundColor: containerBg }]} />

      {/* Sliding active pill — white rounded-rect background sitting within
          the bar behind the active tab's own icon/label, matching
          customerapp's CustomTabBar exactly instead of a floating circle
          above the bar. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.slidingPill,
          {
            width: pillWidth,
            height: PILL_HEIGHT,
            borderRadius: PILL_BORDER_RADIUS,
            top: PILL_TOP,
            backgroundColor: '#ffffff',
            opacity: isMainTabActive ? 1 : 0,
            transform: [{ translateX: notchX }],
          },
        ]}
      />

      <View style={{ flexDirection: 'row', paddingTop: 10, paddingBottom: insets.bottom, flex: 1, zIndex: 2 }}>
        {TABS.map((tab, index) => {
          const isFocused = index === activeIndex;
          const Icon = tab.Icon;
          return (
            <TouchableOpacity
              key={tab.id}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={() => onNavigate(tab.id)}
              style={styles.tabButton}
              activeOpacity={0.75}
            >
              <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                <Icon color={isFocused ? activeTabColor : inactiveTabColor} size={18} />
                <Text
                  style={{
                    color: isFocused ? activeTabColor : inactiveTabColor,
                    fontSize: 9,
                    fontWeight: '900',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    marginTop: 2,
                  }}
                >
                  {t(tab.labelKey)}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'visible',
  },
  barBackground: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  slidingPill: {
    position: 'absolute',
    left: 0,
    zIndex: 1,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default PartnerTabBar;
