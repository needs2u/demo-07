import React, { useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Dimensions,
  Image,
  RefreshControl
} from 'react-native';
import { COLORS } from '../theme/colors';
import { Card, Badge, Button } from '../components/UI';
import { 
  StarIcon, 
  StarEmptyIcon, 
  ChevronRightIcon,
  FileTextIcon,
  BuildingIcon,
  WrenchIcon,
  SettingsIcon,
  MessageSquareIcon,
  UserIcon,
  CheckIcon,
  MapPinIcon,
  CameraIcon
} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { resolveImageUrl } from '../lib/api';

const { width } = Dimensions.get('window');

interface ProfileScreenProps {
  onNavigateTo: (screen: string) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ onNavigateTo }) => {
  const { worker, bookings, logout, refreshWorker } = useWorkerStore();
  const [activeTab, setActiveTab] = useState<'menu' | 'reviews' | 'performance'>('menu');

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);

  const handleLogout = () => {
    logout();
    onNavigateTo('Login');
  };

  const completedCount = worker?.completedJobs || 0;
  const workerRating = worker?.rating || 0;

  const servicesSub = worker?.subcategories?.length 
    ? worker.subcategories.map(s => s.name).join(', ') 
    : 'No services registered yet';

  const menuItems = [
    { id: 'history', label: 'Service History', sub: 'View completed and cancelled jobs', icon: <FileTextIcon color={COLORS.primary} size={20} />, screen: 'JobHistory' },
    { id: 'editProfile', label: 'Edit Profile Details', sub: 'Change name, email, profile photo & categories', icon: <UserIcon color={COLORS.primary} size={20} />, screen: 'EditProfile' },
    { id: 'kyc', label: 'Documents & KYC Scan', sub: worker?.isVerified ? 'Verified Partner' : 'Verification Pending', icon: <FileTextIcon color={COLORS.primary} size={20} />, screen: 'Kyc' },
    { id: 'bank', label: 'Bank Settlement Info', sub: 'Manage bank details', icon: <BuildingIcon color={COLORS.primary} size={20} />, screen: 'BankInfo' },
    { id: 'services', label: 'My Registered Services', sub: servicesSub, icon: <WrenchIcon color={COLORS.primary} size={20} />, screen: 'RegisteredServices' },
    { id: 'settings', label: 'App Settings & Language', sub: 'English, Push notifications enabled', icon: <SettingsIcon color={COLORS.primary} size={20} />, screen: 'Settings' },
    { id: 'support', label: 'Raise Support Ticket', sub: 'FAQ, Call and chat center', icon: <MessageSquareIcon color={COLORS.primary} size={20} />, screen: 'SupportChat' }
  ];

  // Ratings calculation
  const ratedBookings = bookings.filter(b => b.status === 'Completed' && b.rating);
  const totalRatings = ratedBookings.length || 1; // prevent divide by zero
  const ratingBreakdown = [5, 4, 3, 2, 1].map(stars => {
    const count = ratedBookings.filter(b => b.rating === stars).length;
    return { stars, pct: Math.round((count / totalRatings) * 100) };
  });

  // Performance calculations
  const totalBookings = bookings.length;
  const completed = bookings.filter(b => b.status === 'Completed').length;
  const completionRate = totalBookings > 0 ? Math.round((completed / totalBookings) * 100) : 100;
  
  const positiveRatings = ratedBookings.filter(b => b.rating && b.rating >= 4).length;
  const csat = ratedBookings.length > 0 ? Math.round((positiveRatings / ratedBookings.length) * 100) : 100;

  return (
    <View style={styles.container}>
      {/* Tab Selectors */}
      <View style={styles.tabHeader}>
        {[
          { id: 'menu' as const, label: 'My Profile' },
          { id: 'reviews' as const, label: 'Ratings & Reviews' },
          { id: 'performance' as const, label: 'Performance' }
        ].map(tab => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tabBtn, activeTab === tab.id ? styles.tabBtnActive : null]}
            onPress={() => setActiveTab(tab.id)}
          >
            <Text style={[styles.tabText, activeTab === tab.id ? styles.tabTextActive : null]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ==========================================
          TAB 1: CORE PROFILE / MENU LISTS
          ========================================== */}
      {activeTab === 'menu' && (
        <ScrollView 
          style={styles.scroll} 
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          
          {/* Profile Card Summary */}
          <Card style={styles.profileHeaderCard}>
            <TouchableOpacity 
              onPress={() => onNavigateTo('EditProfile')}
              style={styles.avatarCircle}
              activeOpacity={0.8}
            >
              {worker?.avatar && worker.avatar.length > 5 ? (
                <Image source={{ uri: resolveImageUrl(worker.avatar) }} style={{ width: 84, height: 84, borderRadius: 42 }} />
              ) : (
                <UserIcon color={COLORS.textMuted} size={40} />
              )}
              
              <View style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                backgroundColor: COLORS.primary,
                borderRadius: 12,
                width: 24,
                height: 24,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderColor: '#ffffff',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.1,
                shadowRadius: 2,
                elevation: 2
              }}>
                <CameraIcon color="#ffffff" size={12} />
              </View>

              <View style={styles.verifiedTick}>
                <CheckIcon color="#fff" size={14} />
              </View>
            </TouchableOpacity>
            <View style={styles.profileInfoBox}>
              <Text style={styles.profileName}>{worker?.name || 'Worker Name'}</Text>
              <Text style={styles.profileTag}>Needs2U Expert Partner</Text>
              <Text style={styles.profileMeta}>{worker?.phone || 'Phone Number'}</Text>
              {worker?.address ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                  <MapPinIcon color={COLORS.textMuted} size={12} />
                  <Text style={[styles.profileMeta, { marginLeft: 4, fontStyle: 'italic', textAlign: 'center' }]} numberOfLines={2}>
                    {worker.address}
                  </Text>
                </View>
              ) : null}
            </View>
            
            <View style={styles.badgeRow}>
              <Badge label={`${worker?.experienceYears || 0} Years Exp`} type="success" />
              <View style={{ width: 8 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF9C3', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}>
                <StarIcon color="#eab308" size={14} />
                <Text style={{ color: '#854d0e', fontWeight: '700', fontSize: 12, marginLeft: 4 }}>{workerRating.toFixed(1)} Rating</Text>
              </View>
            </View>
          </Card>

          {/* Navigation Menu List */}
          <Card style={styles.menuCard}>
            {menuItems.map((item, idx) => (
              <TouchableOpacity 
                key={idx} 
                style={[styles.menuItem, idx < menuItems.length - 1 ? styles.menuDivider : null]}
                onPress={() => item.screen ? onNavigateTo(item.screen) : null}
              >
                <View style={styles.menuItemLeft}>
                  <View style={styles.menuIconCircle}>
                    <View>{item.icon}</View>
                  </View>
                  <View style={styles.menuDetails}>
                    <Text style={styles.menuLabel}>{item.label}</Text>
                    <Text style={styles.menuSubLabel}>{item.sub}</Text>
                  </View>
                </View>
                <ChevronRightIcon color={COLORS.textMuted} size={20} />
              </TouchableOpacity>
            ))}
          </Card>

          <Button 
            title="Log Out Securely" 
            onPress={handleLogout} 
            variant="danger" 
            size="lg" 
            style={{ width: '100%', marginTop: 10, marginBottom: 20 }}
          />

        </ScrollView>
      )}

      {/* ==========================================
          TAB 2: RATINGS & REVIEWS BREAKDOWN
          ========================================== */}
      {activeTab === 'reviews' && (
        <ScrollView 
          style={styles.scroll} 
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          
          {/* Avg Rating Card */}
          <Card style={styles.ratingOverviewCard}>
            <View style={styles.ratingLeft}>
              <Text style={styles.ratingHuge}>{workerRating}</Text>
              <View style={styles.starsRow}>
                {[...Array(5)].map((_, i) => (
                  <StarIcon key={i} color={i < Math.floor(workerRating) ? COLORS.warning : COLORS.borderLight} size={16} />
                ))}
              </View>
              <Text style={styles.ratingTotalText}>Based on {completedCount} jobs</Text>
            </View>

            <View style={styles.ratingDividerLine} />

            <View style={styles.ratingRight}>
              {ratingBreakdown.map((row) => (
                <View key={row.stars} style={styles.breakdownRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', width: 22 }}>
                    <Text style={[styles.breakdownStarText, { width: 'auto', marginRight: 2 }]}>{row.stars}</Text>
                    <StarIcon color={COLORS.warning} size={10} strokeWidth={1} />
                  </View>
                  <View style={styles.breakdownTrack}>
                    <View style={[styles.breakdownFill, { width: `${row.pct}%` }]} />
                  </View>
                  <Text style={styles.breakdownPctText}>{row.pct}%</Text>
                </View>
              ))}
            </View>
          </Card>

          {/* Customer Reviews list */}
          {bookings.filter(b => b.status === 'Completed' && b.rating).map(b => (
            <Card key={b._id} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <View>
                  <Text style={styles.reviewCustName}>{b.user?.name || 'Customer'}</Text>
                  <Text style={styles.reviewDate}>{b.date}</Text>
                </View>
                <View style={styles.starsRowCompact}>
                  {[...Array(5)].map((_, i) => (
                    i < (b.rating || 0) ? (
                      <StarIcon key={i} color={COLORS.warning} size={12} />
                    ) : (
                      <StarEmptyIcon key={i} color={COLORS.textMuted} size={12} />
                    )
                  ))}
                </View>
              </View>
              <Text style={styles.reviewComment}>"{b.review || 'Great service!'}"</Text>
            </Card>
          ))}

        </ScrollView>
      )}

      {/* ==========================================
          TAB 3: REPUTATION PERFORMANCE DASHBOARD
          ========================================== */}
      {activeTab === 'performance' && (
        <ScrollView 
          style={styles.scroll} 
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          
          <Text style={styles.screenHeading}>Performance & Metrics</Text>
          <Text style={styles.screenSub}>Needs2U Partner trust quality guidelines</Text>

          {[
            { title: 'Job Acceptance Rate', val: '98%', status: 'Excellent', desc: 'Total bookings accepted against incoming alerts.', color: COLORS.primaryDark, pct: 98 },
            { title: 'Job Completion Rate', val: `${completionRate}%`, status: completionRate > 90 ? 'Good' : 'Fair', desc: 'Assigned jobs successfully completed without cancellations.', color: COLORS.accent, pct: completionRate },
            { title: 'Average Response Time', val: '2.4m', status: 'Excellent', desc: 'Accepting job notifications speed within 5 minutes.', color: COLORS.warning, pct: 85 },
            { title: 'Customer Satisfaction (CSAT)', val: `${csat}%`, status: csat > 90 ? 'Outstanding' : 'Good', desc: 'Percentage of 4-star and 5-star ratings collected.', color: COLORS.primary, pct: csat }
          ].map((metric, idx) => (
            <Card key={idx} style={styles.perfCard}>
              <View style={styles.perfHeader}>
                <View>
                  <Text style={styles.perfTitle}>{metric.title}</Text>
                  <Text style={styles.perfDesc}>{metric.desc}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.perfVal, { color: metric.color }]}>{metric.val}</Text>
                  <Badge label={metric.status} type={metric.status === 'Excellent' || metric.status === 'Outstanding' ? 'success' : 'info'} />
                </View>
              </View>

              {/* Progress Bar for the metric */}
              <View style={styles.perfProgressBarTrack}>
                <View style={[styles.perfProgressBarFill, { width: `${metric.pct}%`, backgroundColor: metric.color }]} />
              </View>
            </Card>
          ))}

        </ScrollView>
      )}

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  screenHeading: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  screenSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },

  // Tab Header Styles
  tabHeader: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderBottomWidth: 2.5,
    borderColor: 'transparent',
  },
  tabBtnActive: {
    borderColor: COLORS.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '800',
  },

  // Tab 1: Profile Summary
  profileHeaderCard: {
    padding: 20,
    borderRadius: 18,
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: COLORS.primary,
    position: 'relative',
    marginBottom: 12,
  },
  verifiedTick: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    bottom: 2,
    right: 2,
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  profileInfoBox: {
    alignItems: 'center',
    marginBottom: 4,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  profileTag: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  profileMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    marginTop: 10,
  },

  // Menu List item
  menuCard: {
    padding: 6,
    borderRadius: 16,
    marginBottom: 14,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  menuDivider: {
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuDetails: {
    flex: 1,
  },
  menuLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  menuSubLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },

  // Tab 2: Ratings & Reviews Styles
  ratingOverviewCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  ratingLeft: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingHuge: {
    fontSize: 38,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  starsRow: {
    flexDirection: 'row',
    marginVertical: 6,
  },
  starsRowCompact: {
    flexDirection: 'row',
  },
  ratingTotalText: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  ratingDividerLine: {
    width: 1,
    height: '80%',
    backgroundColor: COLORS.border,
    marginHorizontal: 12,
  },
  ratingRight: {
    flex: 1.3,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 2,
  },
  breakdownStarText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    width: 22,
  },
  breakdownTrack: {
    flex: 1,
    height: 6,
    backgroundColor: COLORS.borderLight,
    borderRadius: 3,
    overflow: 'hidden',
  },
  breakdownFill: {
    height: '100%',
    backgroundColor: COLORS.warning,
    borderRadius: 3,
  },
  breakdownPctText: {
    fontSize: 10,
    color: COLORS.textMuted,
    width: 30,
    textAlign: 'right',
    fontWeight: '600',
  },

  // Reviews Cards
  reviewCard: {
    padding: 14,
    borderRadius: 14,
    marginVertical: 5,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  reviewCustName: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  reviewDate: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  reviewComment: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    lineHeight: 18,
  },

  // Tab 3: Performance Dashboard Styles
  perfCard: {
    padding: 16,
    borderRadius: 16,
    marginVertical: 6,
  },
  perfHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  perfTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  perfDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
    width: width * 0.55,
    lineHeight: 16,
  },
  perfVal: {
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 4,
  },
  perfProgressBarTrack: {
    height: 6,
    backgroundColor: COLORS.borderLight,
    borderRadius: 3,
    width: '100%',
    overflow: 'hidden',
  },
  perfProgressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
});
