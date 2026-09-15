import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Easing, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { useTranslation } from '../constants/translations';
import { HomeIcon, BriefcaseIcon, WalletIcon, BellIcon, UserIcon } from './CustomIcons';

// Same "liquid glass" tab bar design as the customer app's CustomTabBar
// (AppNavigator.tsx): a tinted bar with a floating circular button that
// slides to sit above whichever tab is active, showing that tab's icon in
// white — the inactive tabs keep a small icon + uppercase label underneath.
// Ported using React Native's built-in Animated API instead of Reanimated
// (not installed here, and adding it means wiring up its babel plugin too)
// — the visual result is the same, just driven by the older animation API.

type MainScreen = 'Dashboard' | 'Jobs' | 'Wallet' | 'Notifications' | 'Profile';

const TABS: { id: MainScreen; labelKey: string; Icon: React.FC<{ color?: string; size?: number }> }[] = [
  { id: 'Dashboard', labelKey: 'tab_home', Icon: HomeIcon },
  { id: 'Jobs', labelKey: 'tab_jobs', Icon: BriefcaseIcon },
  { id: 'Wallet', labelKey: 'tab_wallet', Icon: WalletIcon },
  { id: 'Notifications', labelKey: 'tab_alerts', Icon: BellIcon },
  { id: 'Profile', labelKey: 'tab_profile', Icon: UserIcon },
];

const SCREENS_WITH_TAB_BAR = ['Dashboard', 'Jobs', 'Wallet', 'Earnings', 'Notifications', 'Profile', 'Support', 'Vehicles'];

const TAB_HEIGHT = 62;
const CIRCLE_SIZE = 58;
const FAB_TOP_OFFSET = 26;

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

  // notchX holds the floating circle's final (already-centered) left
  // position, so the render below only ever needs `translateX: notchX` —
  // no per-frame arithmetic against a possibly-stale tabWidth.
  const notchX = useRef(new Animated.Value(isMainTabActive ? activeIndex * tabWidth + (tabWidth - CIRCLE_SIZE) / 2 : 0)).current;
  const wasMainTabActiveRef = useRef(isMainTabActive);
  const lastTabWidthRef = useRef(tabWidth);

  useEffect(() => {
    if (!isMainTabActive) {
      wasMainTabActiveRef.current = isMainTabActive;
      return;
    }
    const target = activeIndex * tabWidth + (tabWidth - CIRCLE_SIZE) / 2;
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
  const ActiveIcon = isMainTabActive ? TABS[activeIndex].Icon : null;

  return (
    <View style={[styles.container, { height: totalBarHeight }]}>
      <View style={[styles.barBackground, { height: totalBarHeight, backgroundColor: COLORS.primaryLight }]} />

      <Animated.View
        pointerEvents="none"
        style={[
          styles.floatingButton,
          {
            width: CIRCLE_SIZE,
            height: CIRCLE_SIZE,
            borderRadius: CIRCLE_SIZE / 2,
            top: -FAB_TOP_OFFSET,
            backgroundColor: COLORS.primary,
            opacity: isMainTabActive ? 1 : 0,
            transform: [{ translateX: notchX }],
          },
        ]}
      >
        {ActiveIcon && <ActiveIcon color={COLORS.textLight} size={24} />}
      </Animated.View>

      <View style={{ flexDirection: 'row', paddingTop: 10, paddingBottom: insets.bottom, flex: 1 }}>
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
                {/* Active tab's icon shows in the floating circle instead. */}
                {!isFocused && <Icon color={COLORS.textSecondary} size={18} />}
                <Text
                  style={{
                    color: isFocused ? COLORS.primary : COLORS.textSecondary,
                    fontSize: 9,
                    fontWeight: '900',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    marginTop: isFocused ? 20 : 14,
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
  floatingButton: {
    position: 'absolute',
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default PartnerTabBar;
