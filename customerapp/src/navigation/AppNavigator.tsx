import React, { useEffect, useRef, useCallback, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { io } from 'socket.io-client';
import type * as NotificationsType from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';

// expo-notifications must NOT be imported statically: just evaluating the
// module runs an internal side-effect (DevicePushTokenAutoRegistration.fx)
// that unconditionally throws on Android inside Expo Go (remote push support
// was removed from Expo Go in SDK 53). Requiring it lazily, only outside
// Expo Go, keeps local Expo Go testing working while real builds/dev clients
// still get full push support.
const Notifications: typeof NotificationsType | null = isRunningInExpoGo()
  ? null
  : (require('expo-notifications') as typeof NotificationsType);
import { RootStackParamList, MainTabParamList } from './types';
import { LucideIcon } from '../components/LucideIcon';
import { useTranslation } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { SOCKET_URL } from '../api/client';
import Reanimated, { useAnimatedStyle, useSharedValue, interpolate, withTiming, withSpring, Easing as ReanimatedEasing } from 'react-native-reanimated';
import { getTabBarSharedValue, getTabBarHeight } from '../lib/tabBarShared';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Import Screens
import SplashScreen from '../screens/SplashScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import HomeScreen from '../screens/HomeScreen';
import BookingsScreen from '../screens/BookingsScreen';
import RazorpayCheckoutScreen from '../screens/RazorpayCheckoutScreen';
import N2UHomeScreen from '../screens/N2UHomeScreen';
import N2UCategoriesScreen from '../screens/N2UCategoriesScreen';
import N2UProductScreen from '../screens/N2UProductScreen';
import HelpScreen from '../screens/HelpScreen';
import WalletScreen from '../screens/WalletScreen';
import RewardsScreen from '../screens/RewardsScreen';
import CouponsScreen from '../screens/CouponsScreen';
import TicketsScreen from '../screens/TicketsScreen';
import ServicesScreen from '../screens/ServicesScreen';
import ProfileScreen from '../screens/ProfileScreen';
import CategoriesScreen from '../screens/CategoriesScreen';
import SubcategoryScreen from '../screens/SubcategoryScreen';
import ServiceFormScreen from '../screens/ServiceFormScreen';
import { HouseWorkerDetailsScreen } from '../screens/HouseWorkerDetailsScreen'; // Premium detailed onboarding details
import CartScreen from '../screens/CartScreen';
import SubscriptionsScreen from '../screens/SubscriptionsScreen'; // verified import
import DeliveryFlowScreen from '../screens/DeliveryFlowScreen';
import RegisterScreen from '../screens/RegisterScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { AddressScreen } from '../screens/AddressScreen';
import WorkerListScreen from '../screens/WorkerListScreen';
import WorkerDetailsScreen from '../screens/WorkerDetailsScreen';
import BookingScreen from '../screens/BookingScreen';
import LiveTrackingScreen from '../screens/LiveTrackingScreen';
import BookingCompletedScreen from '../screens/BookingCompletedScreen';

import EditProfileScreen from '../screens/EditProfileScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
import PrivacySafetyScreen from '../screens/PrivacySafetyScreen';
import TermsOfServiceScreen from '../screens/TermsOfServiceScreen';
import SupportFAQScreen from '../screens/SupportFAQScreen';
import LiveChatScreen from '../screens/LiveChatScreen';
import CallSupportScreen from '../screens/CallSupportScreen';
// In-app calling disabled — Phone icons now open the native dialer instead. See InAppCallScreen.tsx.
// import InAppCallScreen from '../screens/InAppCallScreen';
import NotificationScreen from '../screens/NotificationScreen';
import RentalsHomeScreen from '../screens/rentals/RentalsHomeScreen';
import RentalsSearchScreen from '../screens/rentals/RentalsSearchScreen';
import RentalsListingScreen from '../screens/rentals/RentalsListingScreen';
import RentalsPropertyDetailScreen from '../screens/rentals/RentalsPropertyDetailScreen';
import RentalsPostScreen from '../screens/rentals/RentalsPostScreen';
import RentalsScheduleScreen from '../screens/rentals/RentalsScheduleScreen';
import RentalsSavedScreen from '../screens/rentals/RentalsSavedScreen';
import RentalsChatsScreen from '../screens/rentals/RentalsChatsScreen';
import RentalsChatRoomScreen from '../screens/rentals/RentalsChatRoomScreen';
import RentalsAmenitiesScreen from '../screens/rentals/RentalsAmenitiesScreen';
import RentalsApplyScreen from '../screens/rentals/RentalsApplyScreen';
import RentalsMyPropertiesScreen from '../screens/rentals/RentalsMyPropertiesScreen';
import RentalsEditPropertyScreen from '../screens/rentals/RentalsEditPropertyScreen';

// Import B2B Screens
import B2BHomeScreen from '../screens/b2b/B2BHomeScreen';
import B2BSearchScreen from '../screens/b2b/B2BSearchScreen';
import B2BDashboardScreen from '../screens/b2b/B2BDashboardScreen';
import B2BProfileScreen from '../screens/b2b/B2BProfileScreen';
import MyB2BBusinessesScreen from '../screens/b2b/MyB2BBusinessesScreen';
import EditB2BBusinessScreen from '../screens/b2b/EditB2BBusinessScreen';
import MyB2BQuotesScreen from '../screens/b2b/MyB2BQuotesScreen';
import MyB2BChatsScreen from '../screens/b2b/MyB2BChatsScreen';
import B2BChatRoomScreen from '../screens/b2b/B2BChatRoomScreen';

Notifications?.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Screens the admin portal's push composer can deep-link to
const CAMPAIGN_PUSH_ROUTES = ['Coupons', 'Services', 'RentalsHome', 'B2BMain', 'Wallet'];

async function registerForPushNotificationsAsync(): Promise<string | null> {
  // In Expo Go, skip remote push token registration entirely — the module
  // wasn't even loaded (see the top-of-file require guard).
  if (!Notifications) {
    return null;
  }

  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission prompt once a channel exists
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#469ab8ff',
    });
  }

  try {
    if (!Device.isDevice) return null;
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return null;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) {
      // A fake fallback ID would "succeed" with a token that can never
      // receive a real push — worse than not registering, since it looks
      // like registration worked. Fail loudly instead.
      console.warn('[Push] No EAS projectId found in app config — cannot register for push notifications.');
      return null;
    }
    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
    return tokenRes?.data || null;
  } catch (err: any) {
    // Most commonly: no FCM service account key uploaded to the EAS project
    // for Android, or no APNs key for iOS. Surfaced here so it shows up in
    // device/crash logs instead of silently doing nothing.
    console.warn('[Push] Failed to get push token:', err?.message || err);
    return null;
  }
}

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

// Liquid Glass Custom Tab Bar Component
const CustomTabBar = ({ state, descriptors, navigation }: any) => {
  const { width: totalWidth, isTablet } = useResponsive();
  const { isTabBarVisible } = useStore(
    useShallow((state) => ({
      isTabBarVisible: state.isTabBarVisible,
    }))
  );
  // The bar is manually `position: absolute, bottom: 0` (not inside a
  // SafeAreaView), so on any device with a gesture nav bar (most modern
  // Android phones) or the iPhone home indicator, its bottom edge — where
  // the tab labels sit — was rendering right under/behind that system UI
  // instead of clear of it. insets.bottom is that reserved system-UI
  // height (0 on devices with none, e.g. old 3-button Android nav).
  const insets = useSafeAreaInsets();
  // On some Android devices/OS versions, react-native-safe-area-context
  // reports insets.bottom as 0 (or too small) for the gesture-nav area even
  // though it's still physically there on screen — this floor guarantees
  // the bar (and its tab buttons/labels below) never collapses to sit flush
  // against the real screen edge on those devices. Must match the same
  // floor in useBottomTabBarClearance() (tabBarShared.ts), or a screen's
  // scroll-content padding and the bar's actual height can disagree.
  const safeBottomInset = Math.max(insets.bottom, 20);
  // Shared with useBottomTabBarClearance() (tabBarShared.ts) — screens
  // computing their own scroll-content bottom padding read the same
  // constants from there instead of guessing, so they can't drift apart.
  const tabHeight = getTabBarHeight(isTablet);
  const totalBarHeight = tabHeight + safeBottomInset;
  const tabBarSharedValue = getTabBarSharedValue();

  // Fixed theme, same on every screen — was previously swapped per active
  // hero slide on Home; now permanently pinned to the "Grow your business"
  // (B2B) slide's own colors everywhere instead.
  const containerBg = '#DBEAFE';
  const activeTabColor = '#1D4ED8';
  const inactiveTabColor = '#64748B';

  // No longer a floating pill — the bar is edge-to-edge and flush with the
  // bottom of the screen, so it needs no side margins.
  const barWidth = totalWidth;

  const mainTabRoutes = ['HomeTab', 'ServicesTab', 'HelpTab', 'ProfileTab'];
  const tabWidth = barWidth / mainTabRoutes.length;

  // Find which main tab is active or fallback
  const activeRouteName = state.routes[state.index].name;
  const activeMainTabIndex = mainTabRoutes.indexOf(activeRouteName);
  const isMainTabActive = activeMainTabIndex !== -1;

  const getIconNameForRoute = (routeName: string) => {
    if (routeName === 'HomeTab') return 'Home';
    if (routeName === 'N2UTab') return 'Package';
    if (routeName === 'HelpTab') return 'MessageSquare';
    if (routeName === 'ServicesTab') return 'LayoutGrid';
    if (routeName === 'ProfileTab') return 'User';
    return 'HelpCircle';
  };

  // Floating active button — notchX tracks the left edge of the active
  // tab's slot, driving the button's horizontal position.
  const notchX = useSharedValue(isMainTabActive ? activeMainTabIndex * tabWidth : 0);
  // notchX only tracks position while a *main* tab is active — the effect
  // below skips hidden tabs (Rentals/B2B, which have no button) entirely,
  // so notchX is left pointing at wherever it was last visible. Without
  // this ref, landing on a main tab straight from a hidden one animates
  // the button in FROM that stale spot (e.g. Home, if that was the last
  // main tab visited) instead of appearing already in the right place.
  const wasMainTabActiveRef = useRef(isMainTabActive);
  // tabWidth depends on `totalWidth` from useResponsive(), which isn't
  // guaranteed to be settled on the very first render (before layout
  // completes) — the shared value above can initialize with a wrong
  // tabWidth. Tracking the last width used here lets the effect tell
  // "the screen just got measured/resized" apart from "the user switched
  // tabs" — the former snaps instantly, the latter still animates. Without
  // this, a layout correction taking the animate path would visibly slide
  // the button from a wrong position to the right one right after launch,
  // which reads exactly like "the button is in the wrong tab's spot".
  const lastTabWidthRef = useRef(tabWidth);

  useEffect(() => {
    if (isMainTabActive) {
      const target = activeMainTabIndex * tabWidth;
      const widthJustSettled = lastTabWidthRef.current !== tabWidth;
      if (wasMainTabActiveRef.current && !widthJustSettled) {
        // Main tab to main tab, same measured width — spring-based slide
        // (matches the reference's Animated.spring feel) instead of a fixed
        // timing curve, so the pill glides smoothly rather than snapping
        // through a rigid duration.
        notchX.value = withSpring(target, {
          damping: 18,
          stiffness: 180,
          mass: 0.5,
        });
      } else {
        // Becoming visible again after a hidden tab, OR the bar's width
        // just changed (initial layout, rotation, split-screen resize) —
        // snap straight to the correct spot instead of animating from a
        // position computed off a now-stale width.
        notchX.value = target;
      }
    }
    wasMainTabActiveRef.current = isMainTabActive;
    lastTabWidthRef.current = tabWidth;
  }, [state.index, tabWidth, isMainTabActive, activeMainTabIndex]);

  // Sliding pill indicator (matches the reference design exactly: a wide
  // rounded-rect sitting within the bar itself, not a floating circle above
  // it) — sized/positioned the same way as that reference's slidingPill.
  const pillMargin = isTablet ? 24 : 14;
  const pillWidth = tabWidth - pillMargin;
  const pillHeight = isTablet ? 58 : 50;
  const pillBorderRadius = isTablet ? 29 : 25;
  const pillTop = isTablet ? 9 : 7;

  const animatedCircleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: notchX.value + pillMargin / 2 }],
  }));

  useEffect(() => {
    tabBarSharedValue.value = withTiming(isTabBarVisible ? 0 : 1, {
      duration: isTabBarVisible ? 250 : 235,
      easing: isTabBarVisible ? ReanimatedEasing.inOut(ReanimatedEasing.cubic) : ReanimatedEasing.out(ReanimatedEasing.cubic),
    });
  }, [isTabBarVisible, totalBarHeight]);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY = interpolate(
      tabBarSharedValue.value,
      [0, 1],
      [0, totalBarHeight * 1.2]
    );

    const opacity = interpolate(
      tabBarSharedValue.value,
      [0, 1],
      [1, 0]
    );

    const scale = interpolate(
      tabBarSharedValue.value,
      [0, 1],
      [1, 0.98]
    );

    const shadowOpacity = interpolate(
      tabBarSharedValue.value,
      [0, 1],
      [0.45, 0]
    );

    const elevation = interpolate(
      tabBarSharedValue.value,
      [0, 1],
      [8, 0]
    );

    return {
      opacity,
      elevation,
      shadowOpacity,
      transform: [
        { translateY },
        { scale }
      ]
    };
  });

  return (
    <Reanimated.View style={[styles.container, {
      left: 0,
      right: 0,
      bottom: 0,
      height: totalBarHeight,
      overflow: 'visible',
      zIndex: 100,
    }, animatedStyle]}>
      {/* Bar background — edge-to-edge flat rectangle, flush with the
          bottom of the screen (bottom: 0, not floating above it), and
          tall enough (tabHeight + insets.bottom) to extend its color
          behind the system gesture bar/home indicator instead of leaving
          a gap or a hard seam above it. */}
      <View
        style={[
          styles.barBackground,
          {
            bottom: 0,
            height: totalBarHeight,
            borderRadius: 0,
            backgroundColor: containerBg,
          },
        ]}
      />

      {/* Sliding active pill — white rounded-rect background sitting within
          the bar behind the active tab's own icon/label (which render in
          activeTabColor directly, not overlaid separately), matching the
          reference design's slidingPill exactly (shape, white background,
          light-blue border, blue-glow shadow). */}
      <Reanimated.View
        pointerEvents="none"
        style={[
          styles.floatingButton,
          {
            width: pillWidth,
            height: pillHeight,
            borderRadius: pillBorderRadius,
            top: pillTop,
            backgroundColor: '#FFFFFF',
            opacity: isMainTabActive ? 1 : 0,
            zIndex: 1,
          },
          animatedCircleStyle,
        ]}
      />

      <View style={{ flexDirection: 'row', paddingTop: isTablet ? 14 : 10, paddingBottom: safeBottomInset, flex: 1, zIndex: 2 }}>
        {state.routes.map((route: any, index: number) => {
          const isMainTab = mainTabRoutes.includes(route.name);
          if (!isMainTab) return null;

          const { options } = descriptors[route.key];
          const label =
            options.tabBarLabel !== undefined
              ? options.tabBarLabel
              : options.title !== undefined
              ? options.title
              : route.name;

          // Derived from the same activeMainTabIndex the pill's position
          // uses (not a separate state.index === index check against the
          // full route list, which includes hidden tabs like Rentals/B2B) —
          // so the pill and the active tab's own color can never drift out
          // of sync with each other again.
          const isFocused = isMainTabActive && mainTabRoutes[activeMainTabIndex] === route.name;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate({ name: route.name, merge: true });
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          const iconName = getIconNameForRoute(route.name);

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              testID={options.tabBarTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={[styles.tabButton, { height: isTablet ? 60 : 52, paddingBottom: isTablet ? 0 : 3 }]}
              activeOpacity={0.75}
            >
              <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                {/* Icon renders inline for both states now — the sliding
                    pill behind it is just a background indicator, not a
                    separate floating icon layer (matches the reference
                    design, where the active tab's own icon/label render
                    directly in activeColor over the pill). */}
                <LucideIcon
                  name={iconName}
                  size={isTablet ? 24 : 18}
                  color={isFocused ? activeTabColor : inactiveTabColor}
                />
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
                  {label}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </Reanimated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barBackground: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  // Floating active button — flat fill, deliberately no border/shadow.
  floatingButton: {
    position: 'absolute',
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    // Matches the reference slidingPill exactly: white pill background,
    // light blue border, low-opacity blue glow shadow.
    borderWidth: 1.2,
    borderColor: '#BFDBFE',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
});

// Bottom Tab Navigator Setup
const MainTabNavigator = () => {
  const { t } = useTranslation();
  // Was a new inline arrow function on every render of this component
  // (which happens far more often than just language changes — any
  // re-render of an ancestor cascades down here too) — React Navigation
  // treats a changed `tabBar` prop identity as a new component and
  // remounts it, silently resetting CustomTabBar's own animated position
  // state (notchX and the refs tracking it) for the floating active-tab
  // circle. That's what made it "sometimes" drift out of sync with the
  // actual focused tab. CustomTabBar doesn't actually use the `t` prop
  // (labels already come pre-translated via each Tab.Screen's own
  // tabBarLabel below), so this can stay stable with an empty dep array.
  const renderTabBar = useCallback((props: any) => <CustomTabBar {...props} />, []);
  return (
    <Tab.Navigator
      tabBar={renderTabBar}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{ tabBarLabel: t('tab_home') }}
      />
      <Tab.Screen
        name="ServicesTab"
        component={ServicesScreen}
        options={{ tabBarLabel: 'Services' }}
      />
      {/* N2U tab disabled — replaced by the Help tab below. Kept commented, not deleted.
      <Tab.Screen
        name="N2UTab"
        component={N2UHomeScreen}
        options={{ tabBarLabel: 'N2U' }}
      />
      */}
      <Tab.Screen
        name="HelpTab"
        component={HelpScreen}
        options={{ tabBarLabel: 'Help' }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{ tabBarLabel: t('tab_profile') }}
      />
      <Tab.Screen
        name="RentalsHome"
        component={RentalsHomeScreen}
        options={{ tabBarLabel: 'Rentals' }}
      />
      <Tab.Screen
        name="B2BMain"
        component={B2BHomeScreen}
        options={{ tabBarLabel: 'B2B' }}
      />
      <Tab.Screen
        name="B2BSearch"
        component={B2BSearchScreen}
        options={{ tabBarLabel: 'B2B Search' }}
      />
      <Tab.Screen
        name="B2BDashboard"
        component={B2BDashboardScreen}
        options={{ tabBarLabel: 'B2B Dashboard' }}
      />
    </Tab.Navigator>
  );
};

// In-app calling disabled — Phone icons now open the native dialer instead.
// Kept commented (not deleted) in case in-app calling comes back later.
/*
// Global incoming-call listener. The socket is only needed to receive the
// wake-up signal (see backend/src/server.ts `relayIncomingCall`); the actual
// call audio is handled by Twilio inside InAppCallScreen once answered.
const useIncomingCallListener = (onIncomingCall: (data: any) => void) => {
  const { isAuthenticated, user } = useStore();
  const myUserId = (user as any)?.id || (user as any)?._id || '';

  useEffect(() => {
    if (!isAuthenticated || !myUserId) return;

    const callSocket = io(SOCKET_URL, { transports: ['polling', 'websocket'] });
    callSocket.on('connect', () => {
      callSocket.emit('join_room', `user_${myUserId}`);
      callSocket.emit('join_room', myUserId);
    });

    const handleIncomingCall = (data: any) => {
      // Ignore the echo of a call we ourselves just placed.
      if (!data || data.senderId === myUserId) return;
      onIncomingCall(data);
    };
    callSocket.on('incoming_call', handleIncomingCall);

    return () => {
      callSocket.disconnect();
    };
  }, [isAuthenticated, myUserId]);
};

const IncomingCallOverlay = ({ call, onAnswer, onDecline }: { call: any; onAnswer: () => void; onDecline: () => void }) => (
  <View style={overlayStyles.container}>
    <View style={overlayStyles.badge}>
      <View style={overlayStyles.liveDot} />
      <Text style={overlayStyles.badgeText}>INCOMING VOICE CALL</Text>
    </View>
    <Text style={overlayStyles.callerName}>{call?.callerName || 'Service Partner'}</Text>
    <Text style={overlayStyles.bookingText}>
      Booking #{call?.bookingId ? String(call.bookingId).slice(-6) : 'Active'}
    </Text>

    <View style={overlayStyles.avatar}>
      <LucideIcon name="Phone" size={44} color="#22c55e" />
    </View>

    <View style={overlayStyles.actionsRow}>
      <TouchableOpacity onPress={onDecline} style={[overlayStyles.actionBtn, { backgroundColor: '#dc2626' }]}>
        <LucideIcon name="PhoneOff" size={28} color="#ffffff" />
      </TouchableOpacity>
      <TouchableOpacity onPress={onAnswer} style={[overlayStyles.actionBtn, { backgroundColor: '#16a34a' }]}>
        <LucideIcon name="Phone" size={28} color="#ffffff" />
      </TouchableOpacity>
    </View>
  </View>
);

const overlayStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0, bottom: 0, left: 0, right: 0,
    backgroundColor: '#0b1329',
    zIndex: 99999,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingVertical: 60,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#22c55e', marginRight: 6 },
  badgeText: { color: '#22c55e', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  callerName: { color: '#ffffff', fontSize: 24, fontWeight: '800', textAlign: 'center', marginTop: 16 },
  bookingText: { color: '#64748b', fontSize: 13, fontWeight: '600', marginTop: 4 },
  avatar: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: '#1e293b', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#22c55e',
  },
  actionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', width: '100%', maxWidth: 300 },
  actionBtn: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
});
*/

// Root Stack Navigator Setup
// Bumped to v2 — the write side (onStateChange) was removed to fix an OOM
// crash, so this has been read-only since. Devices that saved a state
// before that removal were still restoring it against the app's *current*
// (since-changed) navigator structure, crashing on mount before anything
// could render — a blank white screen on exactly those devices, and no
// others. Renaming the key makes every device start fresh with nothing to
// restore, since nothing writes to either key anymore anyway.
const NAV_STATE_PERSISTENCE_KEY = 'n2u_nav_state_v2';

export const AppNavigator = () => {
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const { user, pushNotifications, updateUserPushToken, checkAuth } = useStore(
    useShallow((state) => ({
      user: state.user,
      pushNotifications: state.pushNotifications,
      updateUserPushToken: state.updateUserPushToken,
      checkAuth: state.checkAuth,
    }))
  );

  // Restores whatever screen the user was actually on, instead of always
  // cold-booting to Splash (which then auto-redirects a logged-in user
  // straight to Home). Android can reclaim this app's whole process while
  // the camera/gallery picker activity is in the foreground — capturing or
  // choosing a photo is one of the most memory-heavy things an Android app
  // can trigger, so on a lower-RAM device the OS kills the backgrounded app
  // to free memory. When the picker returns and Android recreates
  // MainActivity, the JS runtime restarts from scratch with no memory of
  // where the user was — this was showing up as "picking a photo kicks me
  // back to Home" on Rentals/B2B's photo upload screens, but it's not
  // actually specific to those screens; it can happen from anywhere the OS
  // decides to reclaim memory. Persisting nav state (React Navigation's own
  // documented pattern for exactly this) restores the real screen instead.
  const [isNavStateReady, setIsNavStateReady] = useState(false);
  const [initialNavState, setInitialNavState] = useState<any>(undefined);

  useEffect(() => {
    const restoreNavState = async () => {
      try {
        const saved = await AsyncStorage.getItem(NAV_STATE_PERSISTENCE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          setInitialNavState(parsed);
          // checkAuth() rehydrates isAuthenticated/user/token into the
          // in-memory store from AsyncStorage — normally that only ever
          // happens from SplashScreen's own mount effect, but restoring
          // straight to a deep screen means Splash never mounts at all.
          // Without this, a restored screen would render as if logged out
          // (fresh store state defaults to isAuthenticated: false) even
          // though the real session is still valid in storage. Skipped
          // when there's nothing to restore — Splash mounting normally
          // handles that path exactly as before.
          checkAuth();
        }
      } catch (e) {
        console.warn('Failed to restore navigation state:', e);
      } finally {
        setIsNavStateReady(true);
      }
    };
    restoreNavState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Setup push notifications if logged in and the user hasn't opted out
    // in Profile > Notifications. When opted out, clear any previously
    // saved token so the backend actually stops sending — leaving a stale
    // token in place would make the toggle purely cosmetic.
    const userId = (user as any)?.id || (user as any)?._id;
    if (!userId) return;
    if (pushNotifications) {
      registerForPushNotificationsAsync().then(token => {
        if (token) updateUserPushToken(token);
      });
    } else {
      updateUserPushToken(null);
    }
  }, [(user as any)?.id, (user as any)?._id, pushNotifications]);

  useEffect(() => {
    // Route a tapped notification (app backgrounded/closed) to the relevant
    // booking's live tracking screen. No-op in Expo Go — module wasn't loaded.
    if (!Notifications) return;
    const sub = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data as any;
      if (data?.bookingId) {
        navigationRef.current?.navigate('LiveTracking', { bookingId: data.bookingId });
      } else if (CAMPAIGN_PUSH_ROUTES.includes(data?.route)) {
        // Admin campaign "Tap Action Route"
        navigationRef.current?.navigate(data.route);
      }
    });
    return () => sub.remove();
  }, []);

  // In-app calling disabled — Phone icons now open the native dialer instead.
  // const [incomingCall, setIncomingCall] = useState<any>(null);
  // useIncomingCallListener((data) => setIncomingCall(data));
  // const handleAnswerCall = () => {
  //   if (!incomingCall) return;
  //   const call = incomingCall;
  //   setIncomingCall(null);
  //   navigationRef.current?.navigate('InAppCall', {
  //     targetId: call.senderId || call.workerId || call.targetId,
  //     bookingId: call.bookingId,
  //     targetPhone: call.targetPhone,
  //     isIncoming: true,
  //   });
  // };

  // Nothing renders until the persisted state read above finishes — but
  // that's a single fast local AsyncStorage read (milliseconds), and
  // whatever's above this in the tree (AnimatedAppSplash) already has its
  // own logo overlay covering the screen at this point regardless, so this
  // is not a repeat of the earlier blank-white-screen font-loading issue —
  // there's always something visible while this resolves.
  if (!isNavStateReady) {
    return null;
  }

  return (
    <>
    <NavigationContainer
      ref={navigationRef}
      initialState={initialNavState}
    >
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Address" component={AddressScreen} />

        {/* Main Tab Routes */}
        <Stack.Screen name="Main" component={MainTabNavigator} />

        {/* Core Sub Pages */}
        <Stack.Screen name="Categories" component={CategoriesScreen} />
        <Stack.Screen name="N2UCategories" component={N2UCategoriesScreen} />
        <Stack.Screen name="N2UProduct" component={N2UProductScreen} />
        <Stack.Screen name="Subcategory" component={SubcategoryScreen} />
        <Stack.Screen name="DeliveryFlow" component={DeliveryFlowScreen} />
        <Stack.Screen name="WorkerList" component={WorkerListScreen} />
        <Stack.Screen name="WorkerDetails" component={WorkerDetailsScreen} />
        <Stack.Screen name="Booking" component={BookingScreen} />

        {/* Live Tracking & Success Feedback Screens */}
        <Stack.Screen name="LiveTracking" component={LiveTrackingScreen} />
        <Stack.Screen name="BookingCompleted" component={BookingCompletedScreen} />
        <Stack.Screen name="RazorpayCheckout" component={RazorpayCheckoutScreen} />

        {/* Profile & Legal Pages */}
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
        <Stack.Screen name="PrivacySafety" component={PrivacySafetyScreen} />
        <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} />
        <Stack.Screen name="SupportFAQ" component={SupportFAQScreen} />
        <Stack.Screen name="Help" component={HelpScreen as any} />

        {/* Help Pages */}
        <Stack.Screen name="LiveChat" component={LiveChatScreen} />
        <Stack.Screen name="CallSupport" component={CallSupportScreen} />
        {/* In-app calling disabled — Phone icons now open the native dialer instead. */}
        {/* <Stack.Screen name="InAppCall" component={InAppCallScreen} /> */}
        <Stack.Screen name="Notifications" component={NotificationScreen} />
        <Stack.Screen name="Wallet" component={WalletScreen} />
        <Stack.Screen name="Rewards" component={RewardsScreen} />
        <Stack.Screen name="Coupons" component={CouponsScreen} />
        <Stack.Screen name="Services" component={ServicesScreen} />
        <Stack.Screen name="Cart" component={CartScreen} />
        <Stack.Screen name="ServiceForm" component={ServiceFormScreen} />
        <Stack.Screen name="HouseWorkerDetails" component={HouseWorkerDetailsScreen} />
        <Stack.Screen name="Subscriptions" component={SubscriptionsScreen} />
        <Stack.Screen name="Bookings" component={BookingsScreen} />
        <Stack.Screen name="Tickets" component={TicketsScreen} />

        {/* Rentals Flow - Original screens */}
        <Stack.Screen name="RentalsSearch" component={RentalsSearchScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsListing" component={RentalsListingScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsPropertyDetail" component={RentalsPropertyDetailScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsPost" component={RentalsPostScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsMyProperties" component={RentalsMyPropertiesScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsEditProperty" component={RentalsEditPropertyScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsSchedule" component={RentalsScheduleScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsSaved" component={RentalsSavedScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsChats" component={RentalsChatsScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsChatRoom" component={RentalsChatRoomScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsAmenities" component={RentalsAmenitiesScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RentalsApply" component={RentalsApplyScreen} options={{ headerShown: false }} />

        {/* B2B Screens */}
        <Stack.Screen name="B2BProfile" component={B2BProfileScreen} options={{ headerShown: false }} />
        <Stack.Screen name="MyB2BBusinesses" component={MyB2BBusinessesScreen} options={{ headerShown: false }} />
        <Stack.Screen name="EditB2BBusiness" component={EditB2BBusinessScreen} options={{ headerShown: false }} />
        <Stack.Screen name="MyB2BQuotes" component={MyB2BQuotesScreen} options={{ headerShown: false }} />
        <Stack.Screen name="MyB2BChats" component={MyB2BChatsScreen} options={{ headerShown: false }} />
        <Stack.Screen name="B2BChatRoom" component={B2BChatRoomScreen} options={{ headerShown: false }} />
      </Stack.Navigator>
    </NavigationContainer>
    {/* In-app calling disabled — Phone icons now open the native dialer instead.
    {incomingCall && (
      <IncomingCallOverlay
        call={incomingCall}
        onAnswer={handleAnswerCall}
        onDecline={() => setIncomingCall(null)}
      />
    )}
    */}
    </>
  );
};

export default AppNavigator;
