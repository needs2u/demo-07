/**
 * WebSidebar — Desktop left sidebar navigation (≥1024px viewport)
 *
 * Shows on web desktop only. Tab and mobile layouts continue using
 * the existing bottom tab bar (CustomTabBar in AppNavigator).
 *
 * Design: Premium dark sidebar inspired by modern SaaS dashboards.
 * Features: Active route highlight, hover states, brand logo, user avatar.
 */
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
} from 'react-native';
import { LucideIcon } from './LucideIcon';
import { useResponsive } from '../lib/useResponsive';
import { useStore } from '../store/useStore';

interface SidebarNavItem {
  name: string;
  label: string;
  icon: string;
  iconActive: string;
  tabName?: string; // maps to tab route name
  stackName?: string; // maps to stack screen name
}

const NAV_ITEMS: SidebarNavItem[] = [
  { name: 'HomeTab',      label: 'Home',          icon: 'Home',          iconActive: 'Home',          tabName: 'HomeTab' },
  { name: 'ServicesTab',  label: 'Services',      icon: 'LayoutGrid',    iconActive: 'LayoutGrid',    tabName: 'ServicesTab' },
  { name: 'N2UTab',       label: 'N2U Delivery',  icon: 'Package',       iconActive: 'Package',       tabName: 'N2UTab' },
];

const SECONDARY_ITEMS: SidebarNavItem[] = [
  { name: 'Notifications', label: 'Notifications', icon: 'Bell',         iconActive: 'Bell',          stackName: 'Notifications' },
  { name: 'Wallet',        label: 'Wallet',         icon: 'Wallet',       iconActive: 'Wallet',        stackName: 'Wallet' },
  { name: 'Cart',          label: 'Cart',           icon: 'ShoppingCart', iconActive: 'ShoppingCart',  stackName: 'Cart' },
  { name: 'Subscriptions', label: 'Subscriptions',  icon: 'Star',         iconActive: 'Star',          stackName: 'Subscriptions' },
];

interface WebSidebarProps {
  navigation: any;
  state: any; // nav state from NavigationContainer
  activeRouteName: string;
}

export const WebSidebar: React.FC<WebSidebarProps> = ({
  navigation,
  activeRouteName,
}) => {
  const { user } = useStore();
  const { width } = useResponsive();

  const isCollapsed = width < 1280; // Compact icon-only below 1280px
  const sidebarWidth = isCollapsed ? 72 : 240;

  const navigateTo = (item: SidebarNavItem) => {
    if (item.tabName) {
      navigation.navigate('Main', { screen: item.tabName });
    } else if (item.stackName) {
      navigation.navigate(item.stackName as any);
    }
  };

  const isActive = (item: SidebarNavItem) => {
    if (item.tabName && activeRouteName === item.tabName) return true;
    if (item.stackName && activeRouteName === item.stackName) return true;
    return false;
  };

  return (
    <View style={[styles.sidebar, { width: sidebarWidth }]}>

      <View style={styles.divider} />

      {/* User profile chip */}
      {!isCollapsed && (
        <TouchableOpacity
          style={styles.userChip}
          onPress={() => navigation.navigate('ProfileTab')}
          activeOpacity={0.8}
        >
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitial}>
              {(user?.name || user?.email || 'U')[0].toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.userName} numberOfLines={1}>
              {user?.name || 'Welcome!'}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {user?.email || 'Sign in to your account'}
            </Text>
          </View>
          <LucideIcon name="ChevronRight" size={14} color="#94a3b8" />
        </TouchableOpacity>
      )}

      <View style={styles.divider} />

      {/* Primary Navigation */}
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <Text style={[styles.sectionLabel, isCollapsed && { opacity: 0 }]}>MAIN</Text>

        {NAV_ITEMS.map((item) => {
          const active = isActive(item);
          return (
            <TouchableOpacity
              key={item.name}
              style={[
                styles.navItem,
                active && styles.navItemActive,
                isCollapsed && styles.navItemCollapsed,
              ]}
              onPress={() => navigateTo(item)}
              activeOpacity={0.75}
            >
              <LucideIcon
                name={active ? item.iconActive : item.icon}
                size={20}
                color={active ? '#10b981' : '#94a3b8'}
              />
              {!isCollapsed && (
                <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                  {item.label}
                </Text>
              )}
              {active && !isCollapsed && <View style={styles.activeIndicator} />}
            </TouchableOpacity>
          );
        })}

        <View style={styles.divider} />
        <Text style={[styles.sectionLabel, isCollapsed && { opacity: 0 }]}>QUICK ACCESS</Text>

        {SECONDARY_ITEMS.map((item) => {
          const active = isActive(item);
          return (
            <TouchableOpacity
              key={item.name}
              style={[
                styles.navItem,
                active && styles.navItemActive,
                isCollapsed && styles.navItemCollapsed,
              ]}
              onPress={() => navigateTo(item)}
              activeOpacity={0.75}
            >
              <LucideIcon
                name={item.icon}
                size={18}
                color={active ? '#10b981' : '#64748b'}
              />
              {!isCollapsed && (
                <Text style={[styles.navLabel, active && styles.navLabelActive, { fontSize: 13 }]}>
                  {item.label}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Footer */}
      <View style={styles.divider} />
      <TouchableOpacity
        style={[styles.navItem, isCollapsed && styles.navItemCollapsed]}
        onPress={() => navigation.navigate('Help')}
        activeOpacity={0.75}
      >
        <LucideIcon name="HelpCircle" size={18} color="#64748b" />
        {!isCollapsed && <Text style={styles.navLabel}>Help & Support</Text>}
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.navItem, styles.navItemSettings, isCollapsed && styles.navItemCollapsed]}
        onPress={() => navigation.navigate('ProfileTab')}
        activeOpacity={0.75}
      >
        <LucideIcon name="Settings" size={18} color="#64748b" />
        {!isCollapsed && <Text style={styles.navLabel}>Settings</Text>}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  sidebar: {
    height: '100%',
    backgroundColor: '#0f172a',
    paddingTop: 20,
    paddingBottom: 24,
    borderRightWidth: 1,
    borderRightColor: '#1e293b',
    flexDirection: 'column',
  } as any,
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 4,
  },
  logoMark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#063970',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2ea01b',
  },
  logoMarkText: {
    color: '#ffffff',
    fontWeight: '900',
    fontSize: 18,
  },
  brandName: {
    color: '#f8fafc',
    fontWeight: '900',
    fontSize: 17,
    letterSpacing: -0.5,
  },
  brandGreen: {
    color: '#2ea01b',
  },
  brandPurple: {
    color: '#a855f7',
  },
  brandTagline: {
    color: '#475569',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  divider: {
    height: 1,
    backgroundColor: '#1e293b',
    marginHorizontal: 12,
    marginVertical: 8,
  },
  userChip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 10,
    marginVertical: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#063970',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
  userName: {
    color: '#e2e8f0',
    fontWeight: '700',
    fontSize: 13,
  },
  userEmail: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  sectionLabel: {
    color: '#334155',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
    textTransform: 'uppercase',
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
    marginHorizontal: 8,
    marginVertical: 1,
    borderRadius: 10,
    position: 'relative',
  },
  navItemCollapsed: {
    justifyContent: 'center',
    paddingHorizontal: 0,
    marginHorizontal: 8,
  },
  navItemActive: {
    backgroundColor: '#0f2a1a',
  },
  navItemSettings: {
    marginBottom: 4,
  },
  navLabel: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 12,
    flex: 1,
  },
  navLabelActive: {
    color: '#10b981',
    fontWeight: '700',
  },
  activeIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
});

export default WebSidebar;
