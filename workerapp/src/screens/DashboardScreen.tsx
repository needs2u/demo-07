import React, { useEffect, useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity,
  RefreshControl,
  Alert} from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching,
// consistent with the rest of the app's image usage.
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Line, Polyline } from 'react-native-svg';
import { COLORS } from '../theme/colors';

const ArrowUpRightIcon: React.FC<{ color?: string; size?: number }> = ({ color = '#94a3b8', size = 16 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
    <Line x1="7" y1="17" x2="17" y2="7" />
    <Polyline points="7 7 17 7 17 17" />
  </Svg>
);
import { Card, Badge, OfflineToggle } from '../components/UI';
import { 
  BriefcaseIcon, 
  WalletIcon, 
  StarIcon, 
  BellIcon, 
  MapPinIcon, 
  ChevronRightIcon,
  CheckCircleIcon,
  UserIcon,
  BarChartIcon,
  MoonIcon} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { updateWorkerAvailability, resolveImageUrl, getNetWorkerPayout, getCustomerTotal, getDeliveryPlans } from '../lib/api';
import { JobPrice } from '../components/JobPrice';
import * as Location from 'expo-location';
import { useResponsive } from '../lib/useResponsive';
import { calculateDistance, estimateEtaMinutes } from '../lib/distance';

interface DashboardScreenProps {
  isOnline: boolean;
  onToggleOnline: () => void;
  onNavigateTo: (screen: string, params?: any) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onNavigateTo
}) => {
  const insets = useSafeAreaInsets();
  const { isTablet, isLargeTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const statColumns = isLargeTablet ? 4 : isTablet ? 3 : 2;
  const statCardWidthPercent = statColumns === 2 ? 48 : 100 / statColumns - 1.5;
  const { worker, isOnline, setOnlineStatus, bookings, refreshWorker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      isOnline: state.isOnline,
      setOnlineStatus: state.setOnlineStatus,
      bookings: state.bookings,
      refreshWorker: state.refreshWorker,
    }))
  );
  const { t, tName } = useTranslation();

  useEffect(() => {
    if (worker?._id) {
      refreshWorker();
    }
  }, [worker?._id]);

  // A delivery recharge plan changes what a delivery job pays (0 commission),
  // so it is loaded before the job amounts below are worked out.
  const [, setDeliveryPlanLoaded] = useState(false);
  useEffect(() => {
    if (!worker?._id) return;
    getDeliveryPlans(worker._id).then(() => setDeliveryPlanLoaded(true)).catch(() => {});
  }, [worker?._id]);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          t('dash_location_required_title'),
          t('dash_location_required_body'),
          [{ text: t('ok') }]
        );
        return;
      }
      try {
        let loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (loc?.coords && worker?._id) {
          await updateWorkerAvailability(worker._id, isOnline, loc.coords.latitude, loc.coords.longitude);
        }
      } catch (e) {
        console.log('Error getting initial location on dashboard:', e);
      }
    })();
  }, [worker?._id]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);

  const [isTogglingOnline, setIsTogglingOnline] = useState(false);
  const handleToggleOnline = async () => {
    if (!worker || isTogglingOnline) {
      if (!worker) alert(t('dash_profile_not_loaded'));
      return;
    }
    setIsTogglingOnline(true);
    try {
      const newStatus = !isOnline;
      // Was awaiting a live GPS fix (Location.getCurrentPositionAsync,
      // routinely several seconds — much longer indoors or with a cold GPS)
      // before the toggle even sent, so flipping online/offline sat blocked
      // on a location fix the worker never asked for. getLastKnownPositionAsync
      // returns instantly (cached, no GPS wait, undefined if none cached
      // yet) — send the toggle with whatever's already available, then
      // refresh with a real fix afterward in the background, same
      // fire-and-forget shape as this screen's own initial-mount location
      // update further below.
      let lat: number | undefined;
      let lng: number | undefined;
      if (newStatus) {
        try {
          const cached = await Location.getLastKnownPositionAsync();
          if (cached?.coords) {
            lat = cached.coords.latitude;
            lng = cached.coords.longitude;
          }
        } catch (locErr) {
          console.log('Could not get cached location while going online:', locErr);
        }
      }
      await updateWorkerAvailability(worker._id, newStatus, lat, lng);
      setOnlineStatus(newStatus);

      if (newStatus) {
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
          .then((loc) => updateWorkerAvailability(worker._id, true, loc.coords.latitude, loc.coords.longitude).catch(() => {}))
          .catch((err) => console.log('Could not get fresh location after going online:', err));
      }
    } catch (error: any) {
      alert(t('dash_toggle_online_error') + (error?.response?.data?.message || error.message));
      console.error('Error toggling online status:', error);
    } finally {
      setIsTogglingOnline(false);
    }
  };

  const completedBookings = bookings.filter(b => b.status === 'Completed');
  const totalEarnings = completedBookings.reduce((sum, b) => sum + getNetWorkerPayout(b), 0);
  const activeBookings = bookings.filter(b => ['Accepted', 'Enroute', 'Arrived', 'InProgress', 'PaymentPending'].includes(b.status));
  const activeJob = activeBookings[0];
  const activeBookingsCount = activeBookings.length;
  // "Upcoming Job Request" now shows every active/accepted job, not just a
  // 2-item preview of a different (Pending/Assigned) status set — the
  // horizontal scroll handles however many there are.
  const upcomingJobs = activeBookings;
  const recentJobs = bookings.filter(b => b.status === 'Completed').slice(0, 3);

  const getEtaAndDistance = (job: any) => {
    const hasCoords = worker?.lat != null && worker?.lng != null && job?.lat != null && job?.lng != null;
    const distanceKm = hasCoords ? calculateDistance(worker!.lat!, worker!.lng!, job.lat, job.lng) : null;
    return {
      eta: distanceKm !== null ? `${estimateEtaMinutes(distanceKm)} mins` : '—',
      distance: distanceKm !== null ? `${distanceKm.toFixed(1)} km` : '—',
    };
  };

  const stats = [
    {
      label: t('dash_stat_jobs_done'),
      value: `${worker?.completedJobs || 0}`,
      icon: <CheckCircleIcon color="#14336B" size={18} />,
      accentColor: "#14336B",
      bg: "#dce5f4",
      // growth: `+${worker?.completedJobs || 0} total`,
      screen: "JobHistory"
    },
    {
      label: t('dash_stat_rating'),
      value: `${worker?.rating?.toFixed(1) || "0.0"}`,
      icon: <StarIcon color="#7C3AED" size={18} />,
      accentColor: "#7C3AED",
      bg: "#f3e8ff",
      growth: `${worker?.reviews || 0} ${t('dash_reviews_suffix')}`,
      screen: "Profile"
    },
    {
      label: t('dash_stat_earnings'),
      value: `₹${totalEarnings.toFixed(2)}`,
      icon: <WalletIcon color="#16A34A" size={18} />,
      accentColor: "#16A34A",
      bg: "#dcfce7",
      // growth: "Total earned",
      screen: "Wallet"
    },
    {
      label: t('dash_stat_active_jobs'),
      value: `${activeBookingsCount}`,
      icon: <BriefcaseIcon color="#14336B" size={18} />,
      accentColor: "#14336B",
      bg: "#dce5f4",
      // growth: activeBookingsCount > 0 ? `${activeBookingsCount} active` : "None active",
      screen: "Jobs"
    },
  ];

  return (
    <ScrollView 
      style={styles.container} 
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
      }
    >
      
      {/* BEGIN: Header */}
      <LinearGradient
        colors={['#14336B', '#7C3AED']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradientHeader, { paddingTop: insets.top + 10 }]}
      >
        <View style={[styles.headerSafeArea, centerOnTablet]}>
          <View style={styles.headerRow}>
            <Text style={styles.headerTitleText}>
              Needs2U <Text style={styles.headerTitleSub}>Partner</Text>
            </Text>
            
            <View style={styles.headerActions}>
              <TouchableOpacity 
                style={styles.helpBtn}
                onPress={() => onNavigateTo('Support')}
              >
                <Text style={styles.helpText}>❓ {t('dash_help')}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.notificationBtn}
                onPress={() => onNavigateTo('Notifications')}
              >
                <BellIcon color="#000000" size={20} />
                <View style={styles.headerBellBadge} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </LinearGradient>
      {/* END: Header */}

      {/* BEGIN: Main Content Area */}
      <View style={[styles.mainContainer, centerOnTablet]}>
        {/* BEGIN: Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileRow}>
            <TouchableOpacity onPress={() => onNavigateTo('Profile')} style={styles.avatarWrapper}>
              {worker?.avatar && (worker.avatar.startsWith('http') || worker.avatar.startsWith('file') || worker.avatar.startsWith('data:') || worker.avatar.includes('uploads') || worker.avatar.includes('.') || worker.avatar.length > 5) ? (
                <Image
                  source={{ uri: resolveImageUrl(worker.avatar) }}
                  style={{ width: 64, height: 64, borderRadius: 32 }}
                  contentFit="cover"
                />
              ) : (
                <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                  {worker?.avatar && worker.avatar.length <= 5 ? (
                    <Text style={{ fontSize: 32 }}>{worker.avatar}</Text>
                  ) : (
                    <UserIcon color={COLORS.primary} size={36} />
                  )}
                </View>
              )}
              <View style={[styles.avatarActiveDot, { backgroundColor: isOnline ? '#16A34A' : '#94a3b8' }]} />
            </TouchableOpacity>
            
            <View style={styles.profileDetails}>
              <Text style={styles.helloText}>{t('dash_hello_partner')}</Text>
              <Text style={styles.workerNameText}>{worker?.name || t('dash_partner_fallback')}</Text>
              
              <View style={styles.profileRatingRow}>
                <StarIcon color="#7C3AED" size={14} />
                <Text style={styles.ratingValueText}> {worker?.rating?.toFixed(1) || '0.0'}</Text>
                <Text style={styles.reviewsCountText}> ({worker?.reviews || 0} reviews)</Text>
              </View>
            </View>
          </View>

          {/* Availability banner */}
          <View style={[
            styles.availabilityBanner,
            isOnline ? styles.availabilityBannerActive : styles.availabilityBannerInactive
          ]}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.availabilityStatusLabel}>
              </Text>
              <Text style={styles.availabilitySubText}>
                {isOnline ? t('dash_online_desc') : t('dash_offline_desc')}
              </Text>
            </View>
            
            <OfflineToggle isOnline={isOnline} onToggle={handleToggleOnline} loading={isTogglingOnline} />
          </View>
        </View>
        {/* END: Profile Card */}

      {/* KYC VERIFICATION STATUS BANNER — previously nothing on this screen
          told a worker whether their KYC was still pending, or actually
          rejected (vs just "pending"), even though the backend and KycScreen
          both already carry that distinction. */}
      {!worker?.isVerified && (
        <TouchableOpacity
          style={{
            backgroundColor: worker?.kyc?.status === 'Rejected' ? '#FEF2F2' : '#FFFBEB',
            borderWidth: 1.5,
            borderColor: worker?.kyc?.status === 'Rejected' ? '#FCA5A5' : '#FDE68A',
            borderRadius: 16,
            padding: 14,
            marginBottom: 20,
            flexDirection: 'row',
            alignItems: 'center',
          }}
          onPress={() => onNavigateTo('ApplicationStatus')}
          activeOpacity={0.8}
        >
          <View style={{
            width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 12,
            backgroundColor: worker?.kyc?.status === 'Rejected' ? '#FEE2E2' : '#FEF3C7',
          }}>
            <Text style={{ fontSize: 18 }}>{worker?.kyc?.status === 'Rejected' ? '⚠️' : '⏳'}</Text>
          </View>
          <Text style={{
            flex: 1,
            fontSize: 12.5,
            fontWeight: '700',
            color: worker?.kyc?.status === 'Rejected' ? '#991B1B' : '#92400E',
          }}>
            {worker?.kyc?.status === 'Rejected'
              ? t('dash_kyc_banner_rejected')
              : worker?.kyc?.status
              ? t('dash_kyc_banner_pending')
              : t('dash_kyc_banner_not_submitted')}
          </Text>
          <ChevronRightIcon color={worker?.kyc?.status === 'Rejected' ? '#991B1B' : '#92400E'} size={16} />
        </TouchableOpacity>
      )}

      {/* 2.5 ACTIVE ONGOING JOB RECOVERY BANNER */}
      {activeJob && (
        <TouchableOpacity 
          style={{
            backgroundColor: '#16A34A',
            borderRadius: 16,
            padding: 16,
            marginBottom: 20,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            shadowColor: '#16A34A',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
          }}
          onPress={() => {
            // With more than one active booking there's no single job to jump
            // into — send the worker to the full list instead so they can
            // pick which one to resume (previously this always opened
            // whichever booking happened to be first in the array, with no
            // way to reach the others).
            if (activeBookingsCount > 1) {
              onNavigateTo('ActiveJobs');
              return;
            }
            const formattedJob = {
              id: activeJob._id,
              tag: 'Nearby',
              amount: getNetWorkerPayout(activeJob),
              customerTotal: getCustomerTotal(activeJob),
              priorityFee: activeJob.priorityFee || 0,
              serviceType: tName(activeJob.subcategory?.id, activeJob.subcategory?.name || activeJob.serviceName || 'General Service') + ((activeJob.quantity || 1) > 1 ? ` × ${activeJob.quantity}` : ''),
              address: activeJob.address,
              ...getEtaAndDistance(activeJob),
              customerName: activeJob.user?.name || 'Customer',
              // Was '1234567890' — see ActiveJobsScreen.tsx's identical fix.
              customerPhone: activeJob.user?.phone || activeJob.user?.phoneNumber || '',
              duration: activeJob.subcategory?.estimatedTime || '1 hr',
              scheduledDate: activeJob.date || '',
              scheduledTime: activeJob.time || '',
              notes: activeJob.notes || '',
              checklist: ['Verify customer name', 'Check equipment', 'Wear safety gear', 'Confirm service details', 'Clean up workspace'],
              rawBooking: activeJob,
              status: activeJob.status
            };
            onNavigateTo('JobDetails', { job: formattedJob });
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.25)', padding: 10, borderRadius: 30, marginRight: 12 }}>
              <MapPinIcon color="#ffffff" size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#ffffff', fontWeight: '900', fontSize: 14, marginBottom: 2 }}>
                {activeBookingsCount > 1 ? `${activeBookingsCount} Active Jobs` : `${t('dash_active_job_prefix')} ${activeJob.status}`}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
                {activeBookingsCount > 1
                  ? 'Tap to view all'
                  : `${tName(activeJob.subcategory?.id, activeJob.subcategory?.name || t('dash_service_fallback'))} • ${t('dash_tap_to_resume')}`}
              </Text>
            </View>
          </View>
          <ChevronRightIcon color="#ffffff" size={20} />
        </TouchableOpacity>
      )}

      {/* 3. PERFORMANCE STATS GRID */}
      <Text style={styles.sectionTitle}>{t('dash_performance_overview')}</Text>
      <View style={styles.statsGrid}>
        {stats.map((s, idx) => (
          <TouchableOpacity
            key={idx}
            style={[styles.statCard, { borderLeftColor: s.accentColor, width: `${statCardWidthPercent}%` }]}
            activeOpacity={0.8}
            onPress={() => {
              if (s.screen === 'Jobs' && activeBookingsCount > 1) {
                onNavigateTo('ActiveJobs');
              } else if (s.screen) {
                onNavigateTo(s.screen);
              }
            }}
          >
            <View style={styles.statCardHeader}>
              <View style={[styles.statIconContainer, { backgroundColor: s.bg }]}>
                {s.icon}
              </View>
              <ArrowUpRightIcon color="#94a3b8" size={16} />
            </View>
            <Text style={styles.statCardValue}>{s.value}</Text>
            <Text style={styles.statCardLabel}>{s.label}</Text>
            <Text style={styles.statCardGrowth}>{s.growth}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 4. QUICK ACTIONS CARD */}
      <View style={styles.quickActionsCard}>
        <Text style={styles.quickActionsTitle}>{t('dash_quick_actions')}</Text>
        <View style={styles.quickActionRow}>
          {[
            { label: t('dash_my_wallet'), screen: 'Wallet', icon: <WalletIcon color="#14336B" size={22} />, bg: '#dce5f4', textColor: '#14336B' },
            { label: t('dash_stat_earnings'), screen: 'Earnings', icon: <BarChartIcon color="#16A34A" size={22} />, bg: '#dcfce7', textColor: '#16A34A' },
            { label: t('tab_profile'), screen: 'Profile', icon: <UserIcon color="#7C3AED" size={22} />, bg: '#f3e8ff', textColor: '#7C3AED' }
          ].map((act, idx) => (
            <TouchableOpacity
              key={idx}
              style={[styles.quickActionBtn, { backgroundColor: act.bg }]}
              activeOpacity={0.8}
              onPress={() => onNavigateTo(act.screen)}
            >
              <View style={styles.quickActionIconWrapper}>
                {act.icon}
              </View>
              <Text style={[styles.quickActionLabel, { color: act.textColor }]}>{act.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* 5. ACTIVE / UPCOMING JOB SCHEDULED */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('dash_upcoming_job_request')}</Text>
        <TouchableOpacity onPress={() => onNavigateTo('ActiveJobs')}>
          <Text style={styles.seeAllText}>{t('view_all')}</Text>
        </TouchableOpacity>
      </View>

      {isOnline ? (
        upcomingJobs.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {upcomingJobs.map((job) => (
              <Card key={job._id || Math.random().toString()} style={styles.jobCard} onPress={() => {
                const formattedJob = {
                  id: job._id,
                  tag: 'Nearby',
                  amount: getNetWorkerPayout(job),
                  customerTotal: getCustomerTotal(job),
                  priorityFee: job.priorityFee || 0,
                  serviceType: tName(job.subcategory?.id, job.subcategory?.name || job.serviceName || 'General Service') + ((job.quantity || 1) > 1 ? ` × ${job.quantity}` : ''),
                  address: job.address,
                  ...getEtaAndDistance(job),
                  customerName: job.user?.name || 'Customer',
                  // Was '1234567890' — see ActiveJobsScreen.tsx's identical fix.
                  customerPhone: job.user?.phone || job.user?.phoneNumber || '',
                  duration: job.subcategory?.estimatedTime || '1 hr',
                  scheduledDate: job.date || '',
                  scheduledTime: job.time || '',
                  notes: job.notes || '',
                  checklist: ['Verify customer name', 'Check equipment', 'Wear safety gear', 'Confirm service details', 'Clean up workspace'],
                  rawBooking: job,
                  status: job.status
                };
                onNavigateTo('JobDetails', { job: formattedJob });
              }}>
                <View style={styles.jobCardHeader}>
                  <Badge label={job.status} type={job.status === 'PaymentPending' ? 'warning' : job.status === 'Arrived' ? 'warning' : 'success'} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1, justifyContent: 'flex-end' }}>
                    {(job.priorityFee || 0) > 0 ? (
                      <View style={{ backgroundColor: '#f3e8ff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginRight: 8, borderWidth: 1, borderColor: '#7C3AED', flexShrink: 1 }}>
                        <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#5b21b6' }} numberOfLines={1}>⚡ +₹{Number(job.priorityFee || 0).toFixed(2)} Tip</Text>
                      </View>
                    ) : null}
                    <JobPrice customerTotal={getCustomerTotal(job)} partnerEarns={getNetWorkerPayout(job)} priceStyle={styles.jobAmount} />
                  </View>
                </View>
                <Text style={styles.jobServiceTitle} numberOfLines={1}>{tName(job.subcategory?.id, job.subcategory?.name || t('dash_service_fallback'))}</Text>
                <View style={styles.jobDetailRow}>
                  <MapPinIcon color={COLORS.textMuted} size={15} />
                  <Text style={styles.jobDetailText} numberOfLines={1}>{job.address}</Text>
                </View>
                <View style={styles.jobFooterRow}>
                  <Text style={[styles.jobFooterLeft, { flex: 1 }]} numberOfLines={1}>{t('dash_customer_prefix')} {job.user?.name || t('dash_customer_fallback')}</Text>
                  <View style={[styles.jobFooterRight, { flexShrink: 1, marginLeft: 8 }]}>
                    <Text style={styles.jobFooterEta} numberOfLines={1}>{job.date} - {job.time}</Text>
                    <ChevronRightIcon color={COLORS.textSecondary} size={18} />
                  </View>
                </View>
              </Card>
            ))}
          </ScrollView>
        ) : (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyCardTitle}>{t('dash_no_upcoming_jobs')}</Text>
            <Text style={styles.emptyCardSub}>{t('dash_no_upcoming_jobs_desc')}</Text>
          </Card>
        )
      ) : (
        <Card style={styles.emptyCard}>
          <View style={{ marginBottom: 12 }}>
            <MoonIcon color={COLORS.textMuted} size={40} />
          </View>
          <Text style={styles.emptyCardTitle}>{t('dash_you_are_offline')}</Text>
          <Text style={styles.emptyCardSub}>{t('dash_offline_hint')}</Text>
        </Card>
      )}

      {/* 6. RECENT ACTIVITY LIST */}
      <Text style={styles.sectionTitle}>{t('dash_recent_activity')}</Text>
      <Card style={styles.recentActivityCard}>
        {recentJobs.length > 0 ? recentJobs.map((job, idx) => (
          <View key={job._id} style={[styles.activityRow, idx < recentJobs.length - 1 ? styles.activityDivider : null]}>
            <View style={styles.activityLeft}>
              <View style={styles.activityDetails}>
                <Text style={styles.activityTitle}>{tName(job.subcategory?.id, job.subcategory?.name || job.serviceName || job.subServicePreference || t('dash_service_fallback'))}</Text>
                <Text style={styles.activityTime}>{job.date}</Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.activityAmount}>+₹{Number(job.totalAmount || job.subcategory?.price || 500).toFixed(2)}</Text>
              <Text style={styles.activityStatus}>{job.status}</Text>
            </View>
          </View>
        )) : (
          <Text style={{ padding: 10, color: COLORS.textMuted, textAlign: 'center' }}>{t('dash_no_recent_activity')}</Text>
        )}
      </Card>

      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  contentContainer: {
    paddingBottom: 30,
  },
  // Just tall enough for the title row and for the profile card below to
  // overlap its lower edge; it used to carry 60 more of empty colour.
  gradientHeader: {
    paddingTop: 10,
    paddingBottom: 62,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
  },
  headerSafeArea: {
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 0,
  },
  headerTitleText: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '900',
  },
  headerTitleSub: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: '500',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  helpBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginRight: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  helpText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  notificationBtn: {
    position: 'relative',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBellBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#7C3AED',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  mainContainer: {
    paddingHorizontal: 20,
    marginTop: -46,
  },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 32,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 15,
    elevation: 3,
    marginBottom: 20,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrapper: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarImage: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  avatarActiveDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: COLORS.surface,
  },
  profileDetails: {
    marginLeft: 16,
    flex: 1,
  },
  helloText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginBottom: 2,
  },
  workerNameText: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  profileRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  ratingValueText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  reviewsCountText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  availabilityBanner: {
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    marginTop: 20,
  },
  availabilityBannerActive: {
    backgroundColor: 'rgba(22, 163, 74, 0.05)',
    borderColor: 'rgba(22, 163, 74, 0.1)',
  },
  availabilityBannerInactive: {
    backgroundColor: COLORS.background,
    borderColor: COLORS.borderLight,
  },
  availabilityStatusLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  statusOnlineText: {
    color: '#16A34A',
  },
  statusOfflineText: {
    color: COLORS.textSecondary,
  },
  availabilitySubText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
  },

  // Section Headers
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginVertical: 10,
  },
  seeAllText: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  statCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginVertical: 6,
    borderLeftWidth: 4,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  statCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statCardValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
  },
  statCardLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 4,
  },
  statCardGrowth: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    marginTop: 2,
  },

  // Quick Actions Card Wrapper
  quickActionsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  quickActionsTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 14,
  },
  quickActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quickActionBtn: {
    width: '23%',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionIconWrapper: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  quickActionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 13,
  },

  // Job Cards
  jobCard: {
    padding: 16,
    borderRadius: 16,
    width: 280,
    marginRight: 12,
  },
  jobCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  jobAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  jobServiceTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  jobDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 3,
  },
  jobDetailText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 6,
    flex: 1,
  },
  jobFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    paddingTop: 10,
    marginTop: 10,
  },
  jobFooterLeft: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  jobFooterRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  jobFooterEta: {
    fontSize: 11,
    color: COLORS.primaryDark,
    fontWeight: '700',
    marginRight: 4,
  },

  // Empty State Card
  emptyCard: {
    alignItems: 'center',
    padding: 24,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  emptyCardEmoji: {
    fontSize: 40,
    marginBottom: 8,
  },
  emptyCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  emptyCardSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },

  // Recent Activity Card
  recentActivityCard: {
    padding: 12,
    borderRadius: 16,
    marginBottom: 20,
  },
  activityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  activityDivider: {
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
  },
  activityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activityIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  activityDetails: {
    justifyContent: 'center',
  },
  activityTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  activityTime: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  activityAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#16A34A',
  },
  activityStatus: {
    fontSize: 9,
    color: COLORS.textMuted,
    marginTop: 1,
  },
});
