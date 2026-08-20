import React, { useRef, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Platform, Easing, Alert } from 'react-native';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { RootStackParamList, MainTabParamList } from './types';
import { LucideIcon } from '../components/LucideIcon';
import { useTranslation } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';
import { BREAKPOINTS } from '../lib/responsive';
import { useStore } from '../store/useStore';
import Reanimated, { useAnimatedStyle, interpolate, withTiming, Easing as ReanimatedEasing } from 'react-native-reanimated';
import { getTabBarSharedValue } from '../lib/tabBarShared';
import { WebHeader } from '../components/WebHeader';

// Import Screens
import SplashScreen from '../screens/SplashScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import HomeScreen from '../screens/HomeScreen';
import BookingsScreen from '../screens/BookingsScreen';
import N2UHomeScreen from '../screens/N2UHomeScreen';
import N2UCategoriesScreen from '../screens/N2UCategoriesScreen';
import ProductDetailScreen from '../screens/ProductDetailScreen';
import HelpScreen from '../screens/HelpScreen';
import WalletScreen from '../screens/WalletScreen';
import ServicesScreen from '../screens/ServicesScreen';
import ProfileScreen from '../screens/ProfileScreen';
import CategoriesScreen from '../screens/CategoriesScreen';
import SubcategoryScreen from '../screens/SubcategoryScreen';
import ServiceFormScreen from '../screens/ServiceFormScreen';
import { ServiceDetailScreen } from '../screens/ServiceDetailScreen';
import { SubserviceListScreen } from '../screens/SubserviceListScreen';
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
import PrivacySafetyScreen from '../screens/PrivacySafetyScreen';
import TermsOfServiceScreen from '../screens/TermsOfServiceScreen';
import SupportFAQScreen from '../screens/SupportFAQScreen';
import LiveChatScreen from '../screens/LiveChatScreen';
import CallSupportScreen from '../screens/CallSupportScreen';
import InAppCallScreen from '../screens/InAppCallScreen';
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

// Import B2B Screens
import B2BHomeScreen from '../screens/b2b/B2BHomeScreen';
import B2BSearchScreen from '../screens/b2b/B2BSearchScreen';
import B2BDashboardScreen from '../screens/b2b/B2BDashboardScreen';
import B2BProfileScreen from '../screens/b2b/B2BProfileScreen';
import MyB2BBusinessesScreen from '../screens/b2b/MyB2BBusinessesScreen';
import EditB2BBusinessScreen from '../screens/b2b/EditB2BBusinessScreen';
import MyB2BQuotesScreen from '../screens/b2b/MyB2BQuotesScreen';
import { colors as b2bColors } from '../screens/b2b/b2bStyles';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const B2BTab = createBottomTabNavigator();

const B2BTabNavigator = () => {
  return (
    <B2BTab.Navigator
      tabBar={() => null}
      screenOptions={{
        headerShown: false,
      }}
    >
      <B2BTab.Screen name="B2BHome" component={B2BHomeScreen} options={{ tabBarLabel: 'Home' }} />
      <B2BTab.Screen name="B2BSearch" component={B2BSearchScreen} options={{ tabBarLabel: 'Search' }} />
      <B2BTab.Screen name="B2BDashboard" component={B2BDashboardScreen} options={{ tabBarLabel: 'Dashboard' }} />
      <B2BTab.Screen name="B2BUserProfile" component={ProfileScreen as any} options={{ tabBarLabel: 'Profile' }} />
    </B2BTab.Navigator>
  );
};

// Liquid Glass Global Bottom Tab Bar Component
const GlobalBottomTabBar = ({ navigationRef, activeRouteName }: { navigationRef: any; activeRouteName: string }) => {
  const { width } = useResponsive();
  const { t } = useTranslation();
  const isTablet = width >= 600;

  const tabWidth = width / 4;
  const translateX = useRef(new Animated.Value(0)).current;

  const isB2BFlow = ['B2BHome', 'B2BMain', 'B2BSearch', 'B2BDashboard', 'B2BProfile', 'B2BUserProfile', 'B2BTabs', 'MyB2BBusinesses', 'EditB2BBusiness', 'MyB2BQuotes'].includes(activeRouteName);

  // Determine active tab index based on current activeRouteName
  const getActiveTabIndex = () => {
    if (isB2BFlow) {
      if (activeRouteName === 'B2BSearch') return 1;
      if (['B2BDashboard', 'MyB2BBusinesses', 'EditB2BBusiness', 'MyB2BQuotes'].includes(activeRouteName)) return 2;
      if (['B2BUserProfile', 'B2BProfile'].includes(activeRouteName)) return 3;
      return 0; // B2BHome / B2BTabs
    } else {
      if (['ServicesTab', 'Categories', 'ServiceForm', 'Subcategory', 'N2UCategories', 'WorkerList', 'WorkerDetails', 'Booking'].includes(activeRouteName)) {
        return 1; // Services
      }
      if (['N2UTab', 'RentalsHome', 'RentalsSearch', 'DeliveryFlow', 'B2BTabs', 'RentalsListing', 'RentalsPropertyDetail'].includes(activeRouteName)) {
        return 2; // N2U
      }
      if (['ProfileTab', 'EditProfile', 'Wallet', 'Address', 'Bookings', 'Subscriptions', 'PrivacySafety', 'TermsOfService', 'SupportFAQ', 'Help'].includes(activeRouteName)) {
        return 3; // Profile
      }
      return 0; // Home
    }
  };

  const activeIndex = getActiveTabIndex();
  const tabHeight = isTablet ? 76 : 64;

  useEffect(() => {
    Animated.spring(translateX, {
      toValue: activeIndex * tabWidth,
      useNativeDriver: true,
      tension: 65,
      friction: 10,
    }).start();
  }, [activeIndex, tabWidth]);

  const customerTabs = [
    { key: 'Home', label: t('tab_home') || 'Home', icon: 'Home', targetScreen: 'HomeTab' },
    { key: 'Services', label: 'Services', icon: 'Grid', targetScreen: 'ServicesTab' },
    { key: 'N2U', label: 'N2U', icon: 'Package', targetScreen: 'N2UTab' },
    { key: 'Profile', label: 'Profile', icon: 'User', targetScreen: 'ProfileTab' },
  ];

  const b2bTabs = [
    { key: 'B2BHome', label: 'Home', icon: 'Home', targetScreen: 'B2BHome' },
    { key: 'B2BSearch', label: 'Search', icon: 'Search', targetScreen: 'B2BSearch' },
    { key: 'B2BDashboard', label: 'Dashboard', icon: 'Briefcase', targetScreen: 'B2BDashboard' },
    { key: 'B2BProfile', label: 'Profile', icon: 'User', targetScreen: 'B2BUserProfile' },
  ];

  const tabs = isB2BFlow ? b2bTabs : customerTabs;

  return (
    <View style={[styles.container, { 
      height: tabHeight,
      paddingTop: isTablet ? 14 : 10,
      zIndex: 9999,
      elevation: 99,
    }]}>
      {/* Sliding Glass Capsule Indicator */}
      <Animated.View
        style={[
          styles.slidingPill,
          {
            width: tabWidth - (isTablet ? 24 : 16),
            height: isTablet ? 60 : 52,
            borderRadius: isTablet ? 30 : 26,
            top: isTablet ? 14 : 10,
            transform: [{ translateX: Animated.add(translateX, isTablet ? 12 : 8) }],
          },
        ]}
      />

      {tabs.map((tab, index) => {
        const isFocused = activeIndex === index;

        const onPress = () => {
          if (navigationRef.isReady()) {
            if (isB2BFlow) {
              navigationRef.navigate('B2BTabs', { screen: tab.targetScreen });
            } else {
              navigationRef.navigate('Main', { screen: tab.targetScreen });
            }
          }
        };

        return (
          <TouchableOpacity
            key={tab.key}
            onPress={onPress}
            style={[styles.tabButton, { height: isTablet ? 60 : 52, paddingBottom: isTablet ? 0 : 3 }]}
            activeOpacity={0.7}
          >
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              <LucideIcon
                name={tab.icon}
                size={isTablet ? 24 : (isFocused ? 20 : 18)}
                color={isFocused ? '#10B981' : '#94a3b8'}
              />
              <Text
                style={{
                  color: isFocused ? '#10B981' : '#94a3b8',
                  fontSize: isTablet ? 11 : 9,
                  fontWeight: '900',
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                  marginTop: isTablet ? 4 : 2,
                }}
              >
                {tab.label}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

// Bottom Tab Navigator Setup
const MainTabNavigator = () => {
  const { t } = useTranslation();
  return (
    <Tab.Navigator
      tabBar={() => null}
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
      <Tab.Screen
        name="N2UTab"
        component={N2UHomeScreen}
        options={{ tabBarLabel: 'N2U' }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{ tabBarLabel: 'Profile' }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ECF0F3', // Soft UI gray base
    borderTopWidth: 1.5,
    borderTopColor: '#FFFFFF', // High-fidelity top border light reflection
    alignItems: 'flex-start',
    // Neumorphic shadow casting upwards
    shadowColor: '#A3B1C6',
    shadowOffset: { width: 0, height: -5 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slidingPill: {
    position: 'absolute',
    backgroundColor: '#ECF0F3', // Matches container background for seamless Neumorphism
    borderWidth: 1.5,
    borderColor: '#FFFFFF', // White highlight on top/left of the pill
    // Neumorphic dark shadow for extruded bubble effect
    shadowColor: '#97A7C3',
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.6,
    shadowRadius: 5,
    elevation: 4,
  },
});




const sidebarLayoutStyles = StyleSheet.create({
  authWebContainer: {
    flex: 1,
    flexDirection: 'column',
    backgroundColor: '#ffffff',
  },
  webContainer: {
    flex: 1,
    flexDirection: 'column',
    backgroundColor: '#090d16',
  },
  contentContainer: {
    flex: 1,
    backgroundColor: '#F7F9FC',
  },
  navigatorWrapperDesktop: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F7F9FC',
  },
  navigatorWrapperTablet: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F7F9FC',
  },
});


// Root Stack Navigator Setup
export const AppNavigator = () => {
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const { width } = useResponsive();
  const { isAuthenticated, isAuthLoading, checkAuth } = useStore();
  const [activeRouteName, setActiveRouteName] = useState<string>('Login');

  // URL linking config — maps screen names ↔ browser URL paths
  // This makes page refresh restore the same screen (web deep linking)
  const linking = {
    prefixes: [],
    config: {
      screens: {
        Login: 'login',
        Register: 'register',
        Main: {
          screens: {
            HomeTab: '',
            ServicesTab: 'services',
            N2UTab: 'n2u',
            ProfileTab: 'profile',
          },
        },
        Categories: 'categories',
        N2UCategories: 'n2u-categories',
        ProductDetail: 'product/:productId',
        Subcategory: 'subcategory',
        ServiceForm: 'service-form',
        Cart: 'cart',
        WorkerList: 'workers',
        WorkerDetails: 'worker/:id',
        Booking: 'booking',
        LiveTracking: 'tracking/:bookingId',
        BookingCompleted: 'booking-completed',
        Bookings: 'my-bookings',
        Wallet: 'wallet',
        Subscriptions: 'subscriptions',
        Help: 'help',
        Notifications: 'notifications',
        EditProfile: 'edit-profile',
        Address: 'address',
        PrivacySafety: 'privacy',
        TermsOfService: 'terms',
        SupportFAQ: 'support',
        LiveChat: 'chat',
        InAppCall: 'call',
        DeliveryFlow: 'delivery',
        RentalsHome: 'rentals',
        RentalsSearch: 'rentals/search',
        RentalsListing: 'rentals/listing',
        RentalsPropertyDetail: 'rentals/property',
        RentalsPost: 'rentals/post',
        RentalsSchedule: 'rentals/schedule',
        RentalsSaved: 'rentals/saved',
        RentalsChats: 'rentals/chats',
        RentalsChatRoom: 'rentals/chat-room',
        RentalsAmenities: 'rentals/amenities',
        RentalsApply: 'rentals/apply',
        B2BTabs: {
          screens: {
            B2BHome: 'b2b',
            B2BSearch: 'b2b/search',
            B2BDashboard: 'b2b/dashboard',
            B2BUserProfile: 'b2b/profile',
          },
        },
        MyB2BBusinesses: 'b2b/my-businesses',
        EditB2BBusiness: 'b2b/edit-business',
        MyB2BQuotes: 'b2b/my-quotes',
      },
    },
  };

  // Restore session from AsyncStorage on every page load (web refresh fix)
  useEffect(() => {
    checkAuth();
  }, []);

  const isWebNavbar = Platform.OS === 'web' && width >= 768;
  const isDesktop = Platform.OS === 'web' && width >= BREAKPOINTS.largeTablet;

  // STRICT MANDATORY AUTH GATE:
  // Before login (or when !isAuthenticated), ONLY render the Login & Register Stack.
  // No navbar, no HomeScreen, no accidental route leaks possible!
  // While checking stored token, show a blank loading screen (avoids login flash)
  if (isAuthLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#ffffff', justifyContent: 'center', alignItems: 'center' }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 4, borderColor: '#083281', borderTopColor: 'transparent' }} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <NavigationContainer ref={navigationRef} linking={linking as any}>
        <View style={{ flex: 1, backgroundColor: '#ffffff', justifyContent: 'center', alignItems: 'center' }}>
          <View style={isWebNavbar ? (isDesktop ? sidebarLayoutStyles.navigatorWrapperDesktop : sidebarLayoutStyles.navigatorWrapperTablet) : { flex: 1, width: '100%' }}>
            <Stack.Navigator
              initialRouteName="Login"
              screenOptions={{
                headerShown: false,
                animation: 'none',
              }}
            >
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
            </Stack.Navigator>
          </View>
        </View>
      </NavigationContainer>
    );
  }

  // AFTER LOGIN: Full main app with WebHeader navbar & all routes
  const isAuthScreen = ['Login', 'Register', 'Splash', 'Onboarding'].includes(activeRouteName);
  const hideTabBar = ['ServiceDetail', 'SubserviceList', 'Booking', 'Cart', 'LiveTracking', 'InAppCall', 'Splash', 'Onboarding', 'Login', 'Register'].includes(activeRouteName);
  const showWebHeader = isWebNavbar && !isAuthScreen;

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking as any}
      onReady={() => {
        const current = navigationRef.getCurrentRoute();
        if (current?.name) setActiveRouteName(current.name);
      }}
      onStateChange={() => {
        const current = navigationRef.getCurrentRoute();
        if (current?.name) setActiveRouteName(current.name);
      }}
    >
      {/* Platform-aware layout: top header on web desktop/tablet, normal on mobile */}
      <View style={isWebNavbar ? sidebarLayoutStyles.webContainer : { flex: 1 }}>
        {showWebHeader && (
          <WebHeader
            navigation={navigationRef}
            activeRouteName={activeRouteName}
          />
        )}

        {/* Main navigator content wrapped in responsive centered container */}
        <View style={isWebNavbar ? sidebarLayoutStyles.contentContainer : { flex: 1 }}>
          <View style={isWebNavbar ? (isDesktop ? sidebarLayoutStyles.navigatorWrapperDesktop : sidebarLayoutStyles.navigatorWrapperTablet) : { flex: 1 }}>
            <Stack.Navigator
              initialRouteName="Main"
              screenOptions={{
                headerShown: false,
                // Disable slide animation on web (browser handles transitions)
                animation: Platform.OS === 'web' ? 'none' : 'slide_from_right',
              }}
            >
              <Stack.Screen name="Main" component={MainTabNavigator} />
              <Stack.Screen name="Address" component={AddressScreen} />

              {/* Core Sub Pages */}
              <Stack.Screen name="Categories" component={CategoriesScreen} />
              <Stack.Screen name="N2UCategories" component={N2UCategoriesScreen} />
              <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
              <Stack.Screen name="Subcategory" component={SubcategoryScreen} />
              <Stack.Screen name="DeliveryFlow" component={DeliveryFlowScreen} />
              <Stack.Screen name="WorkerList" component={WorkerListScreen} />
              <Stack.Screen name="WorkerDetails" component={WorkerDetailsScreen} />
              <Stack.Screen name="Booking" component={BookingScreen} />

              {/* Live Tracking & Success Feedback Screens */}
              <Stack.Screen name="LiveTracking" component={LiveTrackingScreen} />
              <Stack.Screen name="BookingCompleted" component={BookingCompletedScreen} />

              {/* Profile & Legal Pages */}
              <Stack.Screen name="ProfileTab" component={ProfileScreen} />
              <Stack.Screen name="EditProfile" component={EditProfileScreen} />
              <Stack.Screen name="PrivacySafety" component={PrivacySafetyScreen} />
              <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} />
              <Stack.Screen name="SupportFAQ" component={SupportFAQScreen} />
              <Stack.Screen name="LiveChat" component={LiveChatScreen} />
              <Stack.Screen name="CallSupport" component={CallSupportScreen} />
              <Stack.Screen name="InAppCall" component={InAppCallScreen} />
              <Stack.Screen name="Notifications" component={NotificationScreen} />

              {/* Rentals Stack Routes */}
              <Stack.Screen name="RentalsHome" component={RentalsHomeScreen} />
              <Stack.Screen name="RentalsSearch" component={RentalsSearchScreen} />
              <Stack.Screen name="RentalsListing" component={RentalsListingScreen} />
              <Stack.Screen name="RentalsPropertyDetail" component={RentalsPropertyDetailScreen} />
              <Stack.Screen name="RentalsPost" component={RentalsPostScreen} />
              <Stack.Screen name="RentalsSchedule" component={RentalsScheduleScreen} />
              <Stack.Screen name="RentalsSaved" component={RentalsSavedScreen} />
              <Stack.Screen name="RentalsChats" component={RentalsChatsScreen} />
              <Stack.Screen name="RentalsChatRoom" component={RentalsChatRoomScreen} />
              <Stack.Screen name="RentalsAmenities" component={RentalsAmenitiesScreen} />
              <Stack.Screen name="RentalsApply" component={RentalsApplyScreen} />

              {/* B2B Stack Routes */}
              {/* @ts-ignore */}
              <Stack.Screen name="B2BTabs" component={B2BTabNavigator} />
              <Stack.Screen name="MyB2BBusinesses" component={MyB2BBusinessesScreen} />
              <Stack.Screen name="EditB2BBusiness" component={EditB2BBusinessScreen} />
              <Stack.Screen name="MyB2BQuotes" component={MyB2BQuotesScreen} />

              {/* Utility Pages */}
              <Stack.Screen name="ServiceForm" component={ServiceFormScreen} />
              <Stack.Screen name="ServiceDetail" component={ServiceDetailScreen} />
              <Stack.Screen name="SubserviceList" component={SubserviceListScreen} />
              <Stack.Screen name="Cart" component={CartScreen} />
              <Stack.Screen name="Subscriptions" component={SubscriptionsScreen} />
              <Stack.Screen name="Wallet" component={WalletScreen} />
              <Stack.Screen name="Bookings" component={BookingsScreen} />
              <Stack.Screen name="Help" component={HelpScreen} />
            </Stack.Navigator>

             {(() => {
               return !isWebNavbar && !hideTabBar && (
                 <GlobalBottomTabBar navigationRef={navigationRef} activeRouteName={activeRouteName} />
               );
             })()}
          </View>
        </View>
      </View>
    </NavigationContainer>
  );
};
export default AppNavigator;
