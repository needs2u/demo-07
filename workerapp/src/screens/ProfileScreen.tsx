import React, { useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity,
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
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { resolveImageUrl } from '../lib/api';
import { DeleteAccountModal } from '../components/DeleteAccountModal';
import { useResponsive } from '../lib/useResponsive';

interface ProfileScreenProps {
  onNavigateTo: (screen: string) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ onNavigateTo }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker, bookings, logout, refreshWorker, preferences } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      bookings: state.bookings,
      logout: state.logout,
      refreshWorker: state.refreshWorker,
      preferences: state.preferences,
    }))
  );
  const { t, tName } = useTranslation();
  const [activeTab, setActiveTab] = useState<'menu' | 'reviews' | 'performance'>('menu');
  const [deleteAccountModalVisible, setDeleteAccountModalVisible] = useState(false);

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
    : t('menu_services_empty');

  const languageDisplayName = t(`language_${preferences.language.toLowerCase()}`);

  // Unique icon bg colors per menu item
  const menuItems = [
    { id: 'history',      label: t('menu_service_history'),  sub: t('menu_service_history_sub'),                    icon: <FileTextIcon color="#2E63E7" size={19} />,      iconBg: '#EEF3FE', screen: 'JobHistory' },
    { id: 'editProfile',  label: t('menu_edit_profile'),      sub: t('menu_edit_profile_sub'),                       icon: <UserIcon color="#7C3AED" size={19} />,          iconBg: '#F3EEFF', screen: 'EditProfile' },
    { id: 'kyc',          label: t('menu_kyc'),               sub: worker?.isVerified ? t('menu_kyc_verified') : t('menu_kyc_pending'), icon: <FileTextIcon color="#16A34A" size={19} />, iconBg: '#ECFDF5', screen: 'Kyc' },
    { id: 'bank',         label: t('menu_bank'),              sub: t('menu_bank_sub'),                               icon: <BuildingIcon color={COLORS.primary} size={19} />, iconBg: '#DCE5F4', screen: 'BankInfo' },
    { id: 'services',     label: t('menu_services'),          sub: servicesSub,                                      icon: <WrenchIcon color="#D97706" size={19} />,        iconBg: '#FFFBEB', screen: 'RegisteredServices' },
    { id: 'settings',     label: t('settings_title'),         sub: languageDisplayName + (preferences.pushNotifications ? t('menu_settings_sub_on') : t('menu_settings_sub_off')), icon: <SettingsIcon color="#475569" size={19} />, iconBg: '#F1F5F9', screen: 'Settings' },
    // Was 'SupportChat' — no such screen exists in App.tsx's routing (the
    // real support screen is 'Support', rendered via UtilityScreens), so
    // this silently fell through to the default case (Dashboard) with the
    // tab bar gone too, since 'SupportChat' isn't in PartnerTabBar's list.
    { id: 'support',      label: t('menu_support'),           sub: t('menu_support_sub'),                            icon: <MessageSquareIcon color="#0891B2" size={19} />, iconBg: '#ECFEFF', screen: 'Support' }
  ];

  // Ratings calculation
  const ratedBookings = bookings.filter(b => b.status === 'Completed' && b.rating);
  const totalRatings = ratedBookings.length || 1;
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

      {/* ── Tab Header ── */}
      <View style={[styles.tabHeader, centerOnTablet]}>
        {[
          { id: 'menu' as const, label: t('profile_tab_my_profile') },
          { id: 'reviews' as const, label: t('profile_tab_reviews') },
          { id: 'performance' as const, label: t('profile_tab_performance') }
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
          style={[styles.scroll, centerOnTablet]}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          
          {/* ── Hero Profile Card ── */}
          <View style={styles.profileHeroCard}>
            {/* Dark banner at top */}
            <View style={styles.profileBanner}>
              <View style={styles.profileBannerDeco1} />
              <View style={styles.profileBannerDeco2} />
            </View>

            {/* Avatar overlapping the banner */}
            <TouchableOpacity 
              onPress={() => onNavigateTo('EditProfile')}
              style={styles.avatarWrapper}
              activeOpacity={0.85}
            >
              <View style={styles.avatarCircle}>
                {worker?.avatar && worker.avatar.length > 5 ? (
                  <Image source={{ uri: resolveImageUrl(worker.avatar) }} style={styles.avatarImage} />
                ) : (
                  <UserIcon color={COLORS.textMuted} size={40} />
                )}
              </View>
              {/* Camera badge */}
              <View style={styles.cameraBadge}>
                <CameraIcon color="#fff" size={11} />
              </View>
              {/* Verified tick — was shown unconditionally regardless of
                  actual KYC status, so an unverified worker still saw
                  themselves marked as verified. */}
              {worker?.isVerified && (
                <View style={styles.verifiedTick}>
                  <CheckIcon color="#fff" size={11} />
                </View>
              )}
            </TouchableOpacity>

            {/* Name + tag + phone */}
            <View style={styles.profileInfoBox}>
              <Text style={styles.profileName}>{worker?.name || t('profile_worker_name_fallback')}</Text>
              {worker?.isVerified && (
                <View style={styles.verifiedBadgeRow}>
                  <View style={styles.verifiedDot} />
                  <Text style={styles.profileTag}>{t('profile_verified_tag')}</Text>
                </View>
              )}
              <Text style={styles.profileMeta}>{worker?.phone || t('profile_phone_fallback')}</Text>
              {worker?.address ? (
                <View style={styles.addressRow}>
                  <MapPinIcon color={COLORS.textMuted} size={11} />
                  <Text style={[styles.profileMeta, { marginLeft: 4, fontStyle: 'italic' }]} numberOfLines={2}>
                    {worker.address}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Stats Row */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statVal}>{worker?.experienceYears || 0}</Text>
                <Text style={styles.statUnit}>{t('profile_years_unit')}</Text>
                <Text style={styles.statLabel}>{t('profile_experience')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                  <StarIcon color="#EAB308" size={14} />
                  <Text style={[styles.statVal, { color: '#D97706', marginLeft: 3 }]}>{workerRating.toFixed(1)}</Text>
                </View>
                <Text style={styles.statLabel}>{t('profile_rating')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={[styles.statVal, { color: COLORS.success }]}>{completedCount}</Text>
                <Text style={styles.statLabel}>{t('profile_jobs_done')}</Text>
              </View>
            </View>
          </View>

          {/* ── Navigation Menu List ── */}
          <View style={styles.menuCard}>
            {menuItems.map((item, idx) => (
              <TouchableOpacity 
                key={idx} 
                style={[styles.menuItem, idx < menuItems.length - 1 ? styles.menuDivider : null]}
                onPress={() => item.screen ? onNavigateTo(item.screen) : null}
                activeOpacity={0.7}
              >
                <View style={styles.menuItemLeft}>
                  <View style={[styles.menuIconBox, { backgroundColor: item.iconBg }]}>
                    {item.icon}
                  </View>
                  <View style={styles.menuDetails}>
                    <Text style={styles.menuLabel}>{item.label}</Text>
                    <Text style={styles.menuSubLabel} numberOfLines={1}>{item.sub}</Text>
                  </View>
                </View>
                <View style={styles.menuChevronBox}>
                  <ChevronRightIcon color={COLORS.textMuted} size={16} />
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* ── Log Out ── */}
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
            <Text style={styles.logoutIcon}>⎋</Text>
            <Text style={styles.logoutText}>{t('profile_logout')}</Text>
          </TouchableOpacity>

          {/* ── Delete Account ── */}
          <TouchableOpacity
            style={styles.deleteAccountBtn}
            onPress={() => setDeleteAccountModalVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.deleteAccountText}>Delete Account</Text>
          </TouchableOpacity>

        </ScrollView>
      )}

      <DeleteAccountModal
        visible={deleteAccountModalVisible}
        onClose={() => setDeleteAccountModalVisible(false)}
      />

      {/* ==========================================
          TAB 2: RATINGS & REVIEWS BREAKDOWN
          ========================================== */}
      {activeTab === 'reviews' && (
        <ScrollView
          style={[styles.scroll, centerOnTablet]}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          
          {/* Avg Rating Card */}
          <View style={styles.ratingOverviewCard}>
            <View style={styles.ratingLeft}>
              <Text style={styles.ratingHuge}>{workerRating}</Text>
              <View style={styles.starsRow}>
                {[...Array(5)].map((_, i) => (
                  <StarIcon key={i} color={i < Math.floor(workerRating) ? COLORS.warning : COLORS.borderLight} size={18} />
                ))}
              </View>
              <Text style={styles.ratingTotalText}>{t('profile_based_on')} {completedCount} {t('profile_jobs_suffix')}</Text>
            </View>

            <View style={styles.ratingDividerLine} />

            <View style={styles.ratingRight}>
              {ratingBreakdown.map((row) => (
                <View key={row.stars} style={styles.breakdownRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', width: 24 }}>
                    <Text style={styles.breakdownStarText}>{row.stars}</Text>
                    <StarIcon color={COLORS.warning} size={9} strokeWidth={1} />
                  </View>
                  <View style={styles.breakdownTrack}>
                    <View style={[styles.breakdownFill, { width: `${row.pct}%` }]} />
                  </View>
                  <Text style={styles.breakdownPctText}>{row.pct}%</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Customer Reviews list */}
          {bookings.filter(b => b.status === 'Completed' && b.rating).length === 0 && (
            <View style={styles.reviewEmptyState}>
              <Text style={styles.reviewEmptyIcon}>⭐</Text>
              <Text style={styles.reviewEmptyTitle}>{t('reviews_no_reviews_title')}</Text>
              <Text style={styles.reviewEmptySub}>{t('reviews_no_reviews_sub')}</Text>
            </View>
          )}
          {bookings.filter(b => b.status === 'Completed' && b.rating).map(b => {
            const serviceName = tName(b.subcategory?.id, b.serviceName || b.subcategory?.name || b.subcategory?.title || t('dash_service_fallback'));
            const amount = b.totalAmount ? `₹${Number(b.totalAmount).toFixed(2)}` : null;
            const address = typeof b.address === 'object'
              ? `${(b.address as any)?.street || ''} ${(b.address as any)?.city || ''}`.trim()
              : b.address || null;
            return (
              <View key={b._id} style={styles.reviewCard}>

                {/* ── Top: Customer + Stars ── */}
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewAvatarPlaceholder}>
                    <Text style={styles.reviewAvatarInitial}>{(b.user?.name || 'C')[0].toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.reviewCustName}>{b.user?.name || t('dash_customer_fallback')}</Text>
                    {b.user?.phone ? <Text style={styles.reviewCustPhone}>{b.user.phone}</Text> : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <View style={styles.starsRowCompact}>
                      {[...Array(5)].map((_, i) => (
                        i < (b.rating || 0) ? (
                          <StarIcon key={i} color={COLORS.warning} size={13} />
                        ) : (
                          <StarEmptyIcon key={i} color={COLORS.textMuted} size={13} />
                        )
                      ))}
                    </View>
                    <Text style={styles.reviewRatingNum}>{b.rating}.0 / 5.0</Text>
                  </View>
                </View>

                {/* ── Service Tag + Amount ── */}
                <View style={styles.reviewServiceRow}>
                  <View style={styles.reviewServiceBadge}>
                    <Text style={styles.reviewServiceBadgeText}>{serviceName}</Text>
                  </View>
                  {amount ? (
                    <View style={styles.reviewAmountBadge}>
                      <Text style={styles.reviewAmountText}>{amount}</Text>
                    </View>
                  ) : null}
                </View>

                {/* ── Date / Time ── */}
                <View style={styles.reviewMetaRow}>
                  <Text style={styles.reviewMetaText}>
                    {b.date || '—'}{b.time ? `  ·  ${b.time}` : ''}
                  </Text>
                </View>

                {/* ── Address ── */}
                {address ? (
                  <View style={styles.reviewMetaRow}>
                    <Text style={styles.reviewMetaIcon}>📍</Text>
                    <Text style={styles.reviewMetaText} numberOfLines={2}>{address}</Text>
                  </View>
                ) : null}

                {/* ── Review Quote ── */}
                <View style={styles.reviewCommentBox}>
                  <Text style={styles.reviewComment}>"{b.review || t('reviews_great_service_fallback')}"</Text>
                </View>

              </View>
            );
          })}

        </ScrollView>
      )}

      {/* ==========================================
          TAB 3: REPUTATION PERFORMANCE DASHBOARD
          ========================================== */}
      {activeTab === 'performance' && (
        <ScrollView
          style={[styles.scroll, centerOnTablet]}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          
          <Text style={styles.screenHeading}>{t('perf_heading')}</Text>
          <Text style={styles.screenSub}>{t('perf_sub')}</Text>

          {/* Job Acceptance Rate and Avg Response Time used to be here too,
              both hardcoded (98% / 2.4m for every worker, always "excellent")
              — the backend has no data to compute either (no tracking of
              jobs offered vs. accepted, or offer-to-response timing), so
              rather than keep showing fabricated numbers as if they were
              real performance data, only the two metrics actually computed
              from real bookings stay. */}
          {[
            { title: t('perf_job_completion_rate'), val: `${completionRate}%`, statusKey: completionRate > 90 ? 'good' : 'fair',           desc: t('perf_job_completion_desc'), color: COLORS.accent,      pct: completionRate },
            { title: t('perf_csat'),                val: `${csat}%`,           statusKey: csat > 90 ? 'outstanding' : 'good',             desc: t('perf_csat_desc'),           color: COLORS.primary,     pct: csat }
          ].map((metric, idx) => (
            <View key={idx} style={styles.perfCard}>
              <View style={styles.perfHeader}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={styles.perfTitle}>{metric.title}</Text>
                  <Text style={styles.perfDesc}>{metric.desc}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.perfVal, { color: metric.color }]}>{metric.val}</Text>
                  <Badge label={t(`perf_status_${metric.statusKey}`)} type={metric.statusKey === 'excellent' || metric.statusKey === 'outstanding' ? 'success' : 'info'} />
                </View>
              </View>
              <View style={styles.perfProgressBarTrack}>
                <View style={[styles.perfProgressBarFill, { width: `${metric.pct}%`, backgroundColor: metric.color }]} />
              </View>
            </View>
          ))}

        </ScrollView>
      )}

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F4FB',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 48,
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

  // ── Tab Header ──
  tabHeader: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderBottomWidth: 2.5,
    borderColor: 'transparent',
  },
  tabBtnActive: {
    borderColor: COLORS.accent,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.accent,
    fontWeight: '800',
  },

  // ── Hero Profile Card ──
  profileHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 14,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    alignItems: 'center',
  },
  profileBanner: {
    width: '100%',
    height: 76,
    backgroundColor: COLORS.secondary,
    overflow: 'hidden',
    position: 'relative',
  },
  profileBannerDeco1: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(46,99,231,0.14)',
    top: -60,
    right: -30,
  },
  profileBannerDeco2: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(46,99,231,0.08)',
    top: -20,
    left: 30,
  },
  avatarWrapper: {
    marginTop: -46,
    position: 'relative',
    marginBottom: 10,
  },
  avatarCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  avatarImage: {
    width: 90,
    height: 90,
    borderRadius: 45,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 2,
    right: 0,
    backgroundColor: COLORS.accent,
    borderRadius: 10,
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  verifiedTick: {
    position: 'absolute',
    top: 2,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.success,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  profileInfoBox: {
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  verifiedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    marginBottom: 3,
  },
  verifiedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.success,
    marginRight: 5,
  },
  profileTag: {
    fontSize: 12,
    color: COLORS.success,
    fontWeight: '700',
  },
  profileMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    textAlign: 'center',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },

  // Stats row inside hero card
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    paddingVertical: 14,
    paddingHorizontal: 16,
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#FAFBFF',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  statUnit: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  statLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: COLORS.border,
  },

  // ── Menu card ──
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginBottom: 14,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuDivider: {
    borderBottomWidth: 1,
    borderColor: '#F0F3FA',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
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
  menuChevronBox: {
    marginLeft: 8,
  },

  // ── Log Out button ──
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    paddingVertical: 16,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: '#FECACA',
    elevation: 1,
    shadowColor: '#E4483D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  logoutIcon: {
    fontSize: 18,
    color: '#DC2626',
    marginRight: 8,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.2,
  },

  // ── Delete Account link ──
  deleteAccountBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginBottom: 20,
  },
  deleteAccountText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },

  // ── Ratings Tab ──
  ratingOverviewCard: {
    flexDirection: 'row',
    padding: 18,
    borderRadius: 20,
    alignItems: 'center',
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  ratingLeft: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingHuge: {
    fontSize: 42,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  starsRow: {
    flexDirection: 'row',
    marginVertical: 6,
    gap: 2,
  },
  starsRowCompact: {
    flexDirection: 'row',
    gap: 2,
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
    marginHorizontal: 14,
  },
  ratingRight: {
    flex: 1.4,
    gap: 4,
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
    marginRight: 1,
  },
  breakdownTrack: {
    flex: 1,
    height: 7,
    backgroundColor: COLORS.borderLight,
    borderRadius: 4,
    overflow: 'hidden',
    marginHorizontal: 6,
  },
  breakdownFill: {
    height: '100%',
    backgroundColor: COLORS.warning,
    borderRadius: 4,
  },
  breakdownPctText: {
    fontSize: 10,
    color: COLORS.textMuted,
    width: 28,
    textAlign: 'right',
    fontWeight: '600',
  },

  // Review Cards
  reviewEmptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  reviewEmptyIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  reviewEmptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  reviewEmptySub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  reviewAvatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#B8CBE5',
  },
  reviewAvatarInitial: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.primary,
  },
  reviewCustName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  reviewCustPhone: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  reviewRatingNum: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: 3,
  },
  reviewServiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  reviewServiceBadge: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#B8CBE5',
  },
  reviewServiceBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  reviewAmountBadge: {
    backgroundColor: '#ECFDF5',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#6EE7B7',
  },
  reviewAmountText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#065F46',
  },
  reviewMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  reviewMetaIcon: {
    fontSize: 12,
    marginRight: 6,
    marginTop: 1,
  },
  reviewMetaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: 17,
    fontWeight: '500',
  },
  reviewDate: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  reviewCommentBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
  },
  reviewComment: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    lineHeight: 20,
  },

  // ── Performance Tab ──
  perfCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  perfHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  perfTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  perfDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },
  perfVal: {
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 4,
  },
  perfProgressBarTrack: {
    height: 8,
    backgroundColor: COLORS.borderLight,
    borderRadius: 4,
    width: '100%',
    overflow: 'hidden',
  },
  perfProgressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
});
