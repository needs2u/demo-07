import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { LucideIcon } from '../../components/LucideIcon';
import { B, Tx } from './b2bUi';

// The tab screens that make up the B2B section. While one of them is the
// active tab, the app's bottom bar shows these instead of the main tabs.
export const B2B_TABS = [
  { route: 'B2BMain', label: 'Home', icon: 'Home' },
  { route: 'B2BCategories', label: 'Categories', icon: 'LayoutGrid' },
  { route: 'MyB2B', label: 'My B2B', icon: 'ClipboardList' },
  { route: 'B2BDashboard', label: 'Profile', icon: 'User' },
] as const;

// B2BSearch is part of the section but has no button of its own.
export const B2B_TAB_ROUTES: string[] = [...B2B_TABS.map((tab) => tab.route), 'B2BSearch'];

export const B2BTabBar: React.FC<{
  activeRoute: string;
  onNavigate: (route: string) => void;
  // Height of the icon row and of the system area below it — the same
  // numbers the main bar uses, so screens' bottom padding fits both.
  tabHeight: number;
  bottomInset: number;
  isTablet: boolean;
}> = ({ activeRoute, onNavigate, tabHeight, bottomInset, isTablet }) => (
  <View style={{ flex: 1, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: B.border, flexDirection: 'row', paddingBottom: bottomInset }}>
    {B2B_TABS.map((tab) => {
      const active = activeRoute === tab.route;
      const color = active ? B.primary : B.muted;
      return (
        <TouchableOpacity
          key={tab.route}
          accessibilityRole="button"
          accessibilityState={active ? { selected: true } : {}}
          activeOpacity={0.8}
          onPress={() => { if (!active) onNavigate(tab.route); }}
          style={{ flex: 1, height: tabHeight, alignItems: 'center', justifyContent: 'center' }}
        >
          <LucideIcon name={tab.icon} size={isTablet ? 24 : 20} color={color} />
          <Tx style={{ color, fontSize: isTablet ? 12 : 10.5, fontWeight: active ? '800' : '600', marginTop: 3 }}>{tab.label}</Tx>
        </TouchableOpacity>
      );
    })}
  </View>
);
