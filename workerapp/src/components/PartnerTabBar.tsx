import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';
import { HomeIcon, BriefcaseIcon, WalletIcon, UserIcon } from './CustomIcons';

// Matches the customer app's CustomTabBar (AppNavigator.tsx) exactly: same
// bar/pill dimensions (including tablet scaling), same fixed theme colors,
// same light-blue border + blue-glow shadow on the sliding pill, and the
// same spring physics (damping/stiffness/mass) driving the pill's slide —
// just ported to React Native's built-in Animated API instead of Reanimated
// (not installed here, and adding it means wiring up its babel plugin too;
// Animated.spring accepts the same damping/stiffness/mass tuning Reanimated's
// withSpring does, so the motion itself is unchanged).

type MainScreen = 'Dashboard' | 'Jobs' | 'Wallet' | 'Notifications' | 'Profile';

const TABS: { id: MainScreen; labelKey: string; Icon: React.FC<{ color?: string; size?: number }> }[] = [
  { id: 'Dashboard', labelKey: 'tab_home', Icon: HomeIcon },
  { id: 'Jobs', labelKey: 'tab_jobs', Icon: BriefcaseIcon },
  { id: 'Wallet', labelKey: 'tab_wallet', Icon: WalletIcon },
  { id: 'Profile', labelKey: 'tab_profile', Icon: UserIcon },
];

const SCREENS_WITH_TAB_BAR = ['Dashboard', 'Jobs', 'Wallet', 'Earnings', 'Notifications', 'Profile', 'Support', 'Vehicles'];

// Same base/tablet split as customerapp's tabBarShared.ts's getTabBarHeight.
const TAB_HEIGHT = 68;
const TAB_HEIGHT_TABLET = 78;

interface Props {
  activeScreen: string;
  onNavigate: (screen: MainScreen) => void;
}

export const PartnerTabBar: React.FC<Props> = ({ activeScreen, onNavigate }) => {
  const { width: barWidth, isTablet } = useResponsive();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const tabHeight = isTablet ? TAB_HEIGHT_TABLET : TAB_HEIGHT;
  const pillMargin = isTablet ? 24 : 14;
  const pillHeight = isTablet ? 58 : 50;
  const pillBorderRadius = isTablet ? 29 : 25;
  const pillTop = isTablet ? 9 : 7;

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
  const notchX = useRef(new Animated.Value(isMainTabActive ? activeIndex * tabWidth + pillMargin / 2 : 0)).current;
  const wasMainTabActiveRef = useRef(isMainTabActive);
  const lastTabWidthRef = useRef(tabWidth);

  useEffect(() => {
    if (!isMainTabActive) {
      wasMainTabActiveRef.current = isMainTabActive;
      return;
    }
    const target = activeIndex * tabWidth + pillMargin / 2;
    const widthJustSettled = lastTabWidthRef.current !== tabWidth;
    if (wasMainTabActiveRef.current && !widthJustSettled) {
      // Spring-based slide (matches customerapp's withSpring feel exactly —
      // same damping/stiffness/mass) instead of a fixed timing curve, so the
      // pill glides with the same bounce rather than a stiff linear ease.
      Animated.spring(notchX, {
        toValue: target,
        damping: 18,
        stiffness: 180,
        mass: 0.5,
        useNativeDriver: true,
      }).start();
    } else {
      // Becoming visible again after a hidden tab, OR the bar's width just
      // changed (rotation, split-screen resize) — snap straight to the
      // correct spot instead of animating from a position computed off a
      // now-stale width.
      notchX.setValue(target);
    }
    wasMainTabActiveRef.current = isMainTabActive;
    lastTabWidthRef.current = tabWidth;
  }, [activeIndex, tabWidth, isMainTabActive, notchX, pillMargin]);

  if (!SCREENS_WITH_TAB_BAR.includes(activeScreen)) return null;

  // Math.max floor: react-native-safe-area-context reports insets.bottom as
  // 0 (or too small) for the gesture-nav area on some Android devices/OS
  // versions even though it's still physically there on screen — matches
  // the identical fix in customerapp's CustomTabBar (AppNavigator.tsx).
  const safeBottomInset = Math.max(insets.bottom, 20);
  const totalBarHeight = tabHeight + safeBottomInset;
  const pillWidth = tabWidth - pillMargin;

  // Matches customerapp's CustomTabBar (AppNavigator.tsx) fixed theme colors,
  // so both apps' bottom bars read as the same design language.
  const containerBg = '#DBEAFE';
  const activeTabColor = '#1D4ED8';
  const inactiveTabColor = '#64748B';

  return (
    <View style={[styles.container, { height: totalBarHeight }]}>
      <View style={[styles.barBackground, { height: totalBarHeight, backgroundColor: containerBg }]} />

      {/* Sliding active pill — white rounded-rect background sitting within
          the bar behind the active tab's own icon/label, with the same
          light-blue border + blue-glow shadow as customerapp's floatingButton
          (previously a flat, borderless/shadowless white rect here). */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.slidingPill,
          {
            width: pillWidth,
            height: pillHeight,
            borderRadius: pillBorderRadius,
            top: pillTop,
            backgroundColor: '#ffffff',
            opacity: isMainTabActive ? 1 : 0,
            transform: [{ translateX: notchX }],
          },
        ]}
      />

      <View style={{ flexDirection: 'row', paddingTop: isTablet ? 14 : 10, paddingBottom: safeBottomInset, flex: 1, zIndex: 2 }}>
        {TABS.map((tab, index) => {
          const isFocused = index === activeIndex;
          const Icon = tab.Icon;
          return (
            <TouchableOpacity
              key={tab.id}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={() => onNavigate(tab.id)}
              style={[styles.tabButton, { height: isTablet ? 60 : 52, paddingBottom: isTablet ? 0 : 3 }]}
              activeOpacity={0.75}
            >
              <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                <Icon color={isFocused ? activeTabColor : inactiveTabColor} size={isTablet ? 24 : 18} />
                <Text
                  style={{
                    color: isFocused ? activeTabColor : inactiveTabColor,
                    fontSize: isTablet ? 11 : 9,
                    fontWeight: '900',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    marginTop: isTablet ? 3 : 2,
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
    // Matches customerapp's floatingButton exactly: white pill background
    // (set inline above), light blue border, low-opacity blue glow shadow.
    borderWidth: 1.2,
    borderColor: '#BFDBFE',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default PartnerTabBar;
