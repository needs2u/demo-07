/**
 * WebHeader — Responsive Top Navigation Bar (Web only)
 *
 * Shows on Web at viewport width >= 768px:
 * - >= 1024px (Desktop): Full top navbar with logo, search bar, links, icons, and profile dropdown.
 * - 768px - 1023px (Tablet): Compact top navbar.
 * - < 768px (Mobile): Hidden (standard bottom tabs and mobile headers take over).
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ScrollView,
  Platform,
  Linking,
  Dimensions,
  Alert,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LucideIcon } from './LucideIcon';
import { useResponsive } from '../lib/useResponsive';
import { useStore } from '../store/useStore';
import { useTranslation } from '../constants/translations';
import { useNavigation } from '@react-navigation/native';
import { SERVICE_IMAGES } from '../constants/mockData';

const PLACEHOLDERS = [
  "Search for plumber...",
  "Search for electrician...",
  "Search for house helpers...",
  "Search for daily workers...",
];

const HEADER_THEMES: Record<string, { bg: string; activeColor: string; border: string; activeText: string; linkBgActive: string }> = {
  'all':             { bg: '#E0F2FE', activeColor: '#0284c7', border: '#BAE6FD', activeText: '#0284c7', linkBgActive: '#e0f2fe' },
  'b2b-electronics': { bg: '#EAF8EF', activeColor: '#16A34A', border: '#DCEFE2', activeText: '#16A34A', linkBgActive: '#eefbf3' },
  'b2b-groceries':   { bg: '#F5F3FF', activeColor: '#7C3AED', border: '#E9D5FF', activeText: '#7C3AED', linkBgActive: '#FAF5FF' },
  'b2b-textiles':    { bg: '#FCE7F3', activeColor: '#DB2777', border: '#FBCFE8', activeText: '#DB2777', linkBgActive: '#fdf2f8' },
};

interface WebHeaderProps {
  navigation?: any;
  activeRouteName: string;
}

export const WebHeader: React.FC<WebHeaderProps> = ({
  activeRouteName,
}) => {
  const navigation = useNavigation<any>();
  const { user, isAuthenticated, cart, logout, categories = [], subcategories = [], b2bSelectedTab, savedItems, setSavedOpen, setBuyAgainOpen, openMiniCart } = useStore();
  const isAuthScreen = ['Login', 'Register', 'Splash', 'Onboarding'].includes(activeRouteName);

  if (!isAuthenticated || isAuthScreen) {
    return null;
  }
  const { width } = useResponsive();
  const { t } = useTranslation();

  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [hoveredRecId, setHoveredRecId] = useState<string | null>(null);

  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % PLACEHOLDERS.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  // Breakpoints
  const isTablet = width >= 768 && width < 1024;
  const isDesktop = width >= 1024;

  if (Platform.OS !== 'web' || width < 768) {
    return null;
  }

  const getSearchRecommendations = (query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const ALL_ITEMS: any[] = [
      { id: 'plumber', name: 'Plumber & Pipe Leakage Repair', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', price: '349', rating: '4.8 ★', preselectedOption: 'Pipe Leakage Repair' },
      { id: 'ac-cooling', name: 'AC Filter Cleaning & Servicing', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', price: '399', rating: '4.9 ★', preselectedOption: 'Deep Cleaning' },
      { id: 'carpenter', name: 'Carpenter & Furniture Repair', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', price: '399', rating: '4.9 ★', preselectedOption: 'Furniture Assembly' },
      { id: 'painting', name: 'Painters & Wall Design', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', price: '499', rating: '4.9 ★', preselectedOption: 'Interior Painting' },
      { id: 'electrician', name: 'Electrician Visit & Repairs', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', price: '249', rating: '4.9 ★', preselectedOption: 'Wiring Repair' },
      { id: 'appliance-repair', name: 'Washing Machine & Fridge Repair', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', price: '249', rating: '4.8 ★', preselectedOption: 'Washing Machine Repair' },
      { id: 'cctv-security', name: 'CCTV Camera Installation', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', price: '599', rating: '4.8 ★', preselectedOption: 'CCTV Installation' },
      { id: 'sweeping-mopping', name: 'Full House Deep Cleaning', categoryId: 'house-workers', categoryName: 'House Cleaning', price: '499', rating: '4.8 ★', preselectedOption: 'Standard Mopping' },
      { id: 'hourly-bookings', name: 'Daily Maid & Housekeeping', categoryId: 'house-workers', categoryName: 'House Helpers', price: '₹149/hr', rating: '4.9 ★', preselectedOption: 'General Cleaning' },
      { id: 'kitchen-cleaning', name: 'Kitchen Chimney & Deep Clean', categoryId: 'house-workers', categoryName: 'House Cleaning', price: '549', rating: '4.9 ★', preselectedOption: 'Platform Slab Polish' },
      { id: 'bathroom-cleaning', name: 'Bathroom Sanitize & Clean', categoryId: 'house-workers', categoryName: 'House Cleaning', price: '399', rating: '4.8 ★', preselectedOption: 'Standard Wipe' },
      { id: 'fan-cleaning', name: 'Ceiling Fan Cleaning & Repair', categoryId: 'house-workers', categoryName: 'House Cleaning', price: '299', rating: '4.7 ★', preselectedOption: 'Fan blade cleaning' },
      { id: 'window-cleaning', name: 'Window & Glass Cleaning', categoryId: 'house-workers', categoryName: 'House Cleaning', price: '349', rating: '4.7 ★', preselectedOption: 'Window cleaning' },
      { id: 'babysitter', name: 'Babysitter & Child Care', categoryId: 'house-workers', categoryName: 'House Helpers', price: '₹199/hr', rating: '4.9 ★', preselectedOption: 'Babysitter' },
      { id: 'car-cleaning', name: 'Car Wash & Cleaning', categoryId: 'house-workers', categoryName: 'House Helpers', price: '299', rating: '4.8 ★', preselectedOption: 'Car cleaning' },
      { id: 'delivery-trolley', name: 'Packers & Movers Mini-Truck', categoryId: 'delivery-logistics', categoryName: 'Logistics', price: '999', rating: '4.7 ★', preselectedOption: 'delivery-trolley' },
      { id: 'delivery-bike', name: 'Parcel Courier & Bike Express', categoryId: 'delivery-logistics', categoryName: 'Logistics', price: '₹49', rating: '4.8 ★', preselectedOption: 'delivery-bike' },
      { id: 'delivery-auto', name: 'Auto Goods Carrier Cargo', categoryId: 'delivery-logistics', categoryName: 'Logistics', price: '199', rating: '4.7 ★', preselectedOption: 'delivery-auto' },
      { id: 'construction-labor', name: 'Daily Construction Helpers & Labor', categoryId: 'daily-workers', categoryName: 'Daily Labor', price: '₹499/day', rating: '4.8 ★', preselectedOption: 'construction-labor' },
      { id: 'loading-unloading', name: 'Loaders & Shifting Helpers', categoryId: 'daily-workers', categoryName: 'Daily Labor', price: '299', rating: '4.9 ★', preselectedOption: 'loading-unloading' },
      { id: 'rental-house', name: 'House & Villa Rentals (No Broker)', categoryId: 'rentals', categoryName: 'Rentals', price: 'Direct Owners', rating: '4.8 ★', preselectedOption: 'rental-house' },
      { id: 'rental-pg', name: 'PGs & Hostels Accommodation', categoryId: 'rentals', categoryName: 'Rentals', price: 'Rooms & Beds', rating: '4.7 ★', preselectedOption: 'rental-pg' },
      { id: 'b2b-supplies', name: 'B2B Wholesale Raw Materials & Cargo', categoryId: 'b2b', categoryName: 'B2B Wholesale', price: 'Bulk Quotes', rating: '4.9 ★', preselectedOption: 'b2b-supplies' },
    ];

    const storeSubcats = subcategories.map((s) => ({
      id: s.id,
      name: s.name,
      categoryId: s.categoryId,
      categoryName: categories.find((c) => c.id === s.categoryId)?.title || 'Service',
      price: 'Verified Partner',
      rating: '4.8 ★',
    }));

    const combined = [...ALL_ITEMS];
    storeSubcats.forEach((item) => {
      if (!combined.some((c) => c.id === item.id)) {
        combined.push(item);
      }
    });

    categories.forEach((cat) => {
      combined.push({
        id: `cat-${cat.id}`,
        name: `${cat.title} Category`,
        categoryId: cat.id,
        categoryName: 'Category',
        price: 'All Services',
        rating: 'Category',
        isCategory: true,
      } as any);
    });

    return combined
      .filter((item) => {
        const nameMatch = item.name.toLowerCase().includes(q);
        const catMatch = item.categoryName.toLowerCase().includes(q);
        const idMatch = item.id.toLowerCase().includes(q);
        return nameMatch || catMatch || idMatch;
      })
      .slice(0, 8);
  };

  const getItemImage = (item: any) => {
    const cleanId = item.id.replace('cat-', '');
    const snakeId = cleanId.replace(/-/g, '_');
    if (SERVICE_IMAGES[snakeId]) return SERVICE_IMAGES[snakeId];
    if (SERVICE_IMAGES[cleanId]) return SERVICE_IMAGES[cleanId];
    return require('../../assets/withnobg/entro.png');
  };

  const handleSelectRecommendation = (rec: any) => {
    setSearchQuery(rec.name.replace(' Category', ''));
    setIsSearchFocused(false);

    navigation.navigate('ServiceForm', { 
      subcategoryId: rec.id || rec.categoryId, 
      categoryId: rec.categoryId,
      preselectedOption: rec.preselectedOption
    });
  };

  const handleSearchSubmit = () => {
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearchFocused(false);
    const recs = getSearchRecommendations(q);
    if (recs.length > 0) {
      handleSelectRecommendation(recs[0]);
    } else {
      navigation.navigate('B2BSearch', { category: q });
    }
  };

  const handleLogout = async () => {
    setProfileDropdownOpen(false);
    await logout();
    navigation.navigate('Splash');
  };

  const isActive = (routeName: string) => {
    const name = activeRouteName.toLowerCase();
    if (routeName === 'HomeTab') {
      return name === 'home' || name === 'hometab' || name === 'main';
    }
    if (routeName === 'ServicesTab') {
      return name === 'services' || name === 'servicestab';
    }
    if (routeName === 'N2UTab') {
      return name === 'n2u' || name === 'n2utab' || name === 'n2uhome' || name === 'deliveryflow';
    }
    if (routeName === 'ProfileTab') {
      return name === 'profile' || name === 'profiletab';
    }
    return name === routeName.toLowerCase();
  };

  const handleNav = (routeName: string, screenName?: string) => {
    if (!user && routeName !== 'HomeTab') {
      navigation.navigate('Login');
    } else {
      if (screenName) {
        navigation.navigate(routeName, { screen: screenName });
      } else {
        navigation.navigate(routeName);
      }
    }
  };

  const isN2UPage = isActive('N2UTab') || activeRouteName.toLowerCase().includes('n2ucategor') || activeRouteName.toLowerCase().includes('deliveryflow');
  const currentCategoryTheme = isN2UPage ? (HEADER_THEMES[b2bSelectedTab] || HEADER_THEMES['all']) : null;

  return (
    <View style={[
      styles.headerOuter, 
      currentCategoryTheme && { backgroundColor: currentCategoryTheme.bg, borderBottomWidth: 0, boxShadow: 'none' }
    ]}>
      <View style={styles.headerInner}>
        

        {/* Center: Main Navigation Links */}
        <View style={styles.navLinks}>
          <TouchableOpacity
            style={[styles.linkItem, isActive('HomeTab') && styles.linkItemActive]}
            onPress={() => handleNav('Main', 'HomeTab')}
          >
            <Text style={[styles.linkText, isActive('HomeTab') && styles.linkTextActive]}>Home</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.linkItem, isActive('ServicesTab') && styles.linkItemActive]}
            onPress={() => handleNav('Main', 'ServicesTab')}
          >
            <Text style={[styles.linkText, isActive('ServicesTab') && styles.linkTextActive]}>Services</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.linkItem, 
              isActive('N2UTab') && (currentCategoryTheme ? { backgroundColor: '#FFFFFF' } : styles.linkItemActive)
            ]}
            onPress={() => handleNav('Main', 'N2UTab')}
          >
            <Text 
              style={[
                styles.linkText, 
                isActive('N2UTab') && (currentCategoryTheme ? { color: currentCategoryTheme.activeText, fontWeight: '800' } : styles.linkTextActive)
              ]}
            >
              N2U
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar (Desktop only) */}
        {isDesktop && (
          <View style={[
            styles.searchContainer, 
            currentCategoryTheme && { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: currentCategoryTheme.border }
          ]}>
            <View style={{ marginRight: 8 }}><LucideIcon name="Search" size={16} color="#94a3b8" /></View>
            <TextInput
              style={styles.searchInput}
              placeholder={PLACEHOLDERS[placeholderIndex]}
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text);
                if (!isSearchFocused) setIsSearchFocused(true);
              }}
              onFocus={() => setIsSearchFocused(true)}
              onSubmitEditing={handleSearchSubmit}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => { setSearchQuery(''); setIsSearchFocused(false); }} style={{ padding: 4 }}>
                <LucideIcon name="X" size={15} color="#94a3b8" />
              </TouchableOpacity>
            )}

            {/* Suggestions Dropdown with Images */}
            {isSearchFocused && searchQuery.trim().length > 0 && (
              <View style={styles.searchDropdown}>
                <ScrollView
                  style={styles.dropdownScroll}
                  showsVerticalScrollIndicator={false}
                  nestedScrollEnabled={true}
                >
                  {getSearchRecommendations(searchQuery).map((item) => {
                    const imageSrc = getItemImage(item);
                    const isHovered = hoveredRecId === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[
                          styles.dropdownRow,
                          isHovered && styles.dropdownRowHovered,
                          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                        ]}
                        onPress={() => handleSelectRecommendation(item)}
                        activeOpacity={0.8}
                        {...({
                          onMouseEnter: () => setHoveredRecId(item.id),
                          onMouseLeave: () => setHoveredRecId(null),
                        } as any)}
                      >
                        <ExpoImage
                          source={imageSrc}
                          style={styles.dropdownItemImage}
                          contentFit="cover"
                        />
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text style={[styles.dropdownItemTitle, isHovered && styles.dropdownItemTitleHovered]} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.dropdownItemSubtitle}>
                            {item.categoryName} • {item.price}
                          </Text>
                        </View>
                        <LucideIcon name="ArrowUpRight" size={15} color={isHovered ? '#2ea01b' : '#063970'} />
                      </TouchableOpacity>
                    );
                  })}
                  {getSearchRecommendations(searchQuery).length === 0 && (
                    <View style={styles.emptySearchRow}>
                      <Text style={styles.emptySearchText}>No matching services found</Text>
                    </View>
                  )}
                </ScrollView>
              </View>
            )}
          </View>
        )}

        {/* Right Side: Icons & Profile Dropdown */}
        <View style={styles.rightSection}>
          {/* Notifications Link */}
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => navigation.navigate('Notifications')}
            activeOpacity={0.7}
          >
            <LucideIcon name="Bell" size={20} color="#475569" />
          </TouchableOpacity>

          {isN2UPage ? (
            /* ── N2U-only icons: MiniCart drawer, Saved items, Buy Again ── */
            <>
              {/* N2U Cart → opens slide-out MiniCartDrawer */}
              <TouchableOpacity
                style={styles.iconButton}
                onPress={openMiniCart}
                activeOpacity={0.7}
              >
                <LucideIcon name="ShoppingCart" size={20} color="#475569" />
                {cart.length > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{cart.length}</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Saved Items (Wishlist) */}
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => setSavedOpen(true)}
                activeOpacity={0.7}
              >
                <LucideIcon name="Heart" size={20} color="#475569" />
                {savedItems.length > 0 && (
                  <View style={[styles.badge, { backgroundColor: '#ef4444' }]}>
                    <Text style={styles.badgeText}>{savedItems.length}</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Buy Again */}
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => setBuyAgainOpen(true)}
                activeOpacity={0.7}
              >
                <LucideIcon name="ReorderBag" size={20} color="#475569" />
              </TouchableOpacity>
            </>
          ) : (
            /* ── Home / Services cart → navigates to Cart screen ── */
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => navigation.navigate('Cart')}
              activeOpacity={0.7}
            >
              <LucideIcon name="ShoppingCart" size={20} color="#475569" />
              {cart.length > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{cart.length}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          <View style={styles.verticalDivider} />

          {/* User Menu Trigger */}
          {user ? (
            <View style={{ position: 'relative' }}>
              <TouchableOpacity
                style={styles.profileTrigger}
                onPress={() => setProfileDropdownOpen(!profileDropdownOpen)}
                activeOpacity={0.8}
              >
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>
                    {(user.name || user.email || 'U')[0].toUpperCase()}
                  </Text>
                </View>
                {isDesktop && (
                  <View style={{ marginLeft: 4 }}><LucideIcon name="ChevronDown" size={14} color="#64748b" /></View>
                )}
              </TouchableOpacity>

              {/* Profile Dropdown Overlay */}
              {profileDropdownOpen && (
                <View style={styles.dropdownMenu}>
                  <TouchableOpacity
                    style={styles.dropdownHeader}
                    onPress={() => {
                      setProfileDropdownOpen(false);
                      navigation.navigate('ProfileTab');
                    }}
                  >
                    <Text style={styles.dropdownUser}>{user.name || 'User'}</Text>
                    <Text style={styles.dropdownEmail} numberOfLines={1}>{user.email}</Text>
                  </TouchableOpacity>
                  <View style={styles.dropdownDivider} />
                  
                  <TouchableOpacity
                    style={styles.dropdownItem}
                    onPress={() => {
                      setProfileDropdownOpen(false);
                      navigation.navigate('ProfileTab');
                    }}
                  >
                    <View style={{ marginRight: 10 }}><LucideIcon name="User" size={16} color="#64748b" /></View>
                    <Text style={styles.dropdownItemText}>My Profile</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.dropdownItem}
                    onPress={() => {
                      setProfileDropdownOpen(false);
                      navigation.navigate('Wallet');
                    }}
                  >
                    <View style={{ marginRight: 10 }}><LucideIcon name="Wallet" size={16} color="#64748b" /></View>
                    <Text style={styles.dropdownItemText}>Wallet</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.dropdownItem}
                    onPress={() => {
                      setProfileDropdownOpen(false);
                      navigation.navigate('Subscriptions');
                    }}
                  >
                    <View style={{ marginRight: 10 }}><LucideIcon name="Star" size={16} color="#64748b" /></View>
                    <Text style={styles.dropdownItemText}>Subscriptions</Text>
                  </TouchableOpacity>

                  <View style={styles.dropdownDivider} />
                  
                  <TouchableOpacity style={styles.dropdownItemLogout} onPress={handleLogout}>
                    <View style={{ marginRight: 10 }}><LucideIcon name="LogOut" size={16} color="#ef4444" /></View>
                    <Text style={styles.dropdownItemTextLogout}>Logout</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ) : (
            <TouchableOpacity
              style={styles.loginButton}
              onPress={() => navigation.navigate('Login')}
            >
              <Text style={styles.loginButtonText}>Sign In</Text>
            </TouchableOpacity>
          )}

        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerOuter: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    zIndex: 100,
    // Shadow
    boxShadow: '0px 2px 8px rgba(0, 0, 0, 0.05)',
  } as any,
  headerInner: {
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoMark: {
    width: 38,
    height: 38,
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
    fontSize: 20,
  },
  brandName: {
    color: '#0f172a',
    fontWeight: '900',
    fontSize: 18,
    letterSpacing: -0.5,
  },
  brandGreen: {
    color: '#2ea01b',
  },
  brandPurple: {
    color: '#a855f7',
  },
  brandTagline: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 24,
  },
  linkItem: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginHorizontal: 2,
  },
  linkItemActive: {
    backgroundColor: '#eaf5e8',
  },
  linkText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  linkTextActive: {
    color: '#2ea01b',
    fontWeight: '700',
  },
  searchContainer: {
    position: 'relative',
    flex: 1,
    maxWidth: 400,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 40,
    marginHorizontal: 24,
    zIndex: 9999,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    padding: 0,
    outlineStyle: 'none', // removes web focus border
  } as any,
  searchDropdown: {
    position: 'absolute',
    top: 46,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    boxShadow: '0px 8px 16px rgba(15, 23, 42, 0.12)',
    elevation: 10,
    overflow: 'hidden',
    zIndex: 99999,
    paddingVertical: 6,
  },
  dropdownScroll: {
    maxHeight: 340,
  },
  dropdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  dropdownRowHovered: {
    backgroundColor: '#eff6ff',
    borderLeftWidth: 4,
    borderLeftColor: '#2ea01b',
  },
  dropdownItemImage: {
    width: 40,
    height: 40,
    borderRadius: 10,
    marginRight: 12,
    backgroundColor: '#e2e8f0',
  },
  dropdownItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  dropdownItemTitleHovered: {
    color: '#2ea01b',
  },
  dropdownItemSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  emptySearchRow: {
    padding: 16,
    alignItems: 'center',
  },
  emptySearchText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    padding: 8,
    marginHorizontal: 4,
    borderRadius: 20,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#2ea01b',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  verticalDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#cbd5e1',
    marginHorizontal: 12,
  },
  profileTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderRadius: 24,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#063970',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  profileName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginLeft: 8,
    maxWidth: 80,
  },
  loginButton: {
    backgroundColor: '#063970',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
  },
  loginButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 42,
    right: 0,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    width: 220,
    boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.1)',
    elevation: 8,
    paddingVertical: 8,
    zIndex: 1000,
  } as any,
  dropdownHeader: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  dropdownUser: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  dropdownEmail: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginVertical: 6,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dropdownItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  dropdownItemLogout: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dropdownItemTextLogout: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ef4444',
  },
});

export default WebHeader;
