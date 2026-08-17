import React, { useEffect, useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Dimensions,
  RefreshControl,
  Modal,
  Image,
  Alert,
  Linking
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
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
  MoonIcon,
  WrenchIcon,
  QrCodeIcon
} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { updateWorkerAvailability, updateWorkerProfile, uploadImage, resolveImageUrl, getNetWorkerPayout } from '../lib/api';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
const { width } = Dimensions.get('window');

interface DashboardScreenProps {
  isOnline: boolean;
  onToggleOnline: () => void;
  onNavigateTo: (screen: string, params?: any) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onNavigateTo
}) => {
  const insets = useSafeAreaInsets();
  const { worker, isOnline, setOnlineStatus, bookings, refreshWorker } = useWorkerStore();

  useEffect(() => {
    if (worker?._id) {
      refreshWorker();
    }
  }, [worker?._id]);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Location Required',
          'Needs2U requires location access to find jobs near you.',
          [{ text: 'OK' }]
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

  const [isUploadingQr, setIsUploadingQr] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const handlePickAndUploadQr = async () => {
    if (!worker?._id) return;
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        alert('Permission to access gallery is required!');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setIsUploadingQr(true);
        const uploadedUrl = await uploadImage(result.assets[0].uri);
        await updateWorkerProfile(worker._id, { qrCode: uploadedUrl });
        await refreshWorker();
        alert('Payment QR Code uploaded successfully!');
      }
    } catch (error: any) {
      console.error("Error uploading QR code. Message:", error?.message, "Stack:", error?.stack);
      alert("Failed to upload QR code.");
    } finally {
      setIsUploadingQr(false);
    }
  };

  const handleToggleOnline = async () => {
    if (!worker) {
      alert("Worker profile not loaded yet.");
      return;
    }
    try {
      const newStatus = !isOnline;
      let lat: number | undefined;
      let lng: number | undefined;
      if (newStatus) {
        try {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          lat = loc.coords.latitude;
          lng = loc.coords.longitude;
        } catch (locErr) {
          console.log('Could not get location while going online:', locErr);
        }
      }
      await updateWorkerAvailability(worker._id, newStatus, lat, lng);
      setOnlineStatus(newStatus);
    } catch (error: any) {
      alert("Error toggling online status: " + (error?.response?.data?.message || error.message));
      console.error('Error toggling online status:', error);
    }
  };

  const handleQrCodePress = () => {
    if (worker?.qrCode) {
      setShowQrModal(true);
    } else {
      handlePickAndUploadQr();
    }
  };

  const completedBookings = bookings.filter(b => b.status === 'Completed');
  const totalEarnings = completedBookings.reduce((sum, b) => sum + getNetWorkerPayout(b), 0);
  const activeJob = bookings.find(b => ['Accepted', 'Enroute', 'Arrived', 'InProgress', 'PaymentPending'].includes(b.status));
  const activeBookingsCount = bookings.filter(b => ['Accepted', 'Enroute', 'Arrived', 'InProgress', 'PaymentPending'].includes(b.status)).length;
  const upcomingJobs = bookings.filter(b => b.status === 'Pending' || b.status === 'Assigned' || b.status === 'Accepted').slice(0, 2);
  const recentJobs = bookings.filter(b => b.status === 'Completed').slice(0, 3);

  const stats = [
    { 
      label: "Jobs Done", 
      value: `${worker?.completedJobs || 0}`, 
      icon: <CheckCircleIcon color="#083281" size={18} />, 
      accentColor: "#083281", 
      bg: "#e0f2fe", 
      // growth: `+${worker?.completedJobs || 0} total`,
      screen: "JobHistory"
    },
    { 
      label: "Rating", 
      value: `${worker?.rating?.toFixed(1) || "0.0"}`, 
      icon: <StarIcon color="#ea580c" size={18} />, 
      accentColor: "#ea580c", 
      bg: "#ffedd5", 
      growth: `${worker?.reviews || 0} reviews`,
      screen: "Profile"
    },
    { 
      label: "Earnings", 
      value: `₹${totalEarnings}`, 
      icon: <WalletIcon color="#16a34a" size={18} />, 
      accentColor: "#16a34a", 
      bg: "#dcfce7", 
      // growth: "Total earned",
      screen: "Wallet"
    },
    { 
      label: "Active Jobs", 
      value: `${activeBookingsCount}`, 
      icon: <BriefcaseIcon color="#7c3aed" size={18} />, 
      accentColor: "#7c3aed", 
      bg: "#f3e8ff", 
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
        colors={['#84a9e6ff', '#06b6d4']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradientHeader, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.headerSafeArea}>
          <View style={styles.headerRow}>
            <Text style={styles.headerTitleText}>
              Needs2U <Text style={styles.headerTitleSub}>Partner</Text>
            </Text>
            
            <View style={styles.headerActions}>
              <TouchableOpacity 
                style={styles.helpBtn}
                onPress={() => onNavigateTo('Support')}
              >
                <Text style={styles.helpText}>❓ Help</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.notificationBtn}
                onPress={() => onNavigateTo('Notifications')}
              >
                <BellIcon color="#ffffff" size={22} />
                <View style={styles.headerBellBadge} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </LinearGradient>
      {/* END: Header */}

      {/* BEGIN: Main Content Area */}
      <View style={styles.mainContainer}>
        {/* BEGIN: Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileRow}>
            <TouchableOpacity onPress={() => onNavigateTo('Profile')} style={styles.avatarWrapper}>
              {worker?.avatar && (worker.avatar.startsWith('http') || worker.avatar.startsWith('file') || worker.avatar.startsWith('data:') || worker.avatar.includes('uploads') || worker.avatar.includes('.') || worker.avatar.length > 5) ? (
                <Image 
                  source={{ uri: resolveImageUrl(worker.avatar) }} 
                  style={{ width: 64, height: 64, borderRadius: 32 }}
                  resizeMode="cover"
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
              <View style={[styles.avatarActiveDot, { backgroundColor: isOnline ? '#10b981' : '#94a3b8' }]} />
            </TouchableOpacity>
            
            <View style={styles.profileDetails}>
              <Text style={styles.helloText}>Hello Partner! 👋</Text>
              <Text style={styles.workerNameText}>{worker?.name || 'Partner'}</Text>
              
              <View style={styles.profileRatingRow}>
                <StarIcon color="#fbbf24" size={14} />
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
                {/* Status: <Text style={isOnline ? styles.statusOnlineText : styles.statusOfflineText}>
                  {isOnline ? 'Online & Active' : 'Offline / Inactive'}
                </Text> */}
              </Text>
              <Text style={styles.availabilitySubText}>
                {isOnline ? 'Receiving local job requests nearby' : 'Go online to start receiving work'}
              </Text>
            </View>
            
            <OfflineToggle isOnline={isOnline} onToggle={handleToggleOnline} />
          </View>
        </View>
        {/* END: Profile Card */}

      {/* 2.5 ACTIVE ONGOING JOB RECOVERY BANNER */}
      {activeJob && (
        <TouchableOpacity 
          style={{
            backgroundColor: '#2CA01C', // Emerald 500 for high visibility
            borderRadius: 16,
            padding: 16,
            marginBottom: 20,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            shadowColor: '#2CA01C',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
          }}
          onPress={() => {
            const formattedJob = {
              id: activeJob._id,
              tag: 'Nearby',
              amount: getNetWorkerPayout(activeJob),
              priorityFee: activeJob.priorityFee || 0,
              serviceType: activeJob.subcategory?.name || activeJob.serviceName || 'General Service',
              address: activeJob.address,
              eta: '15 mins',
              distance: '3.2 km',
              customerName: activeJob.user?.name || 'Customer',
              customerPhone: activeJob.user?.phone || activeJob.user?.phoneNumber || '1234567890',
              duration: activeJob.subcategory?.estimatedTime || '1 hr',
              notes: 'Please call when you reach the gate.',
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
                Active Job: {activeJob.status}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
                {activeJob.subcategory?.name || 'Service'} • Tap to resume
              </Text>
            </View>
          </View>
          <ChevronRightIcon color="#ffffff" size={20} />
        </TouchableOpacity>
      )}

      {/* 3. PERFORMANCE STATS GRID */}
      <Text style={styles.sectionTitle}>Performance Overview</Text>
      <View style={styles.statsGrid}>
        {stats.map((s, idx) => (
          <TouchableOpacity 
            key={idx} 
            style={[styles.statCard, { borderLeftColor: s.accentColor }]}
            activeOpacity={0.8}
            onPress={() => {
              if (s.screen) onNavigateTo(s.screen);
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
        <Text style={styles.quickActionsTitle}>Quick Actions</Text>
        <View style={styles.quickActionRow}>
          {[
            { label: 'My QR Code', screen: 'QRCode', icon: <QrCodeIcon color="#083281" size={22} />, bg: '#e2eaf4', textColor: '#083281' },
            { label: 'My Wallet', screen: 'Wallet', icon: <WalletIcon color="#083281" size={22} />, bg: '#eef2ff', textColor: '#083281' },
            { label: 'Earnings', screen: 'Earnings', icon: <BarChartIcon color="#ef4444" size={22} />, bg: '#ffe4e6', textColor: '#ef4444' },
            { label: 'Profile', screen: 'Profile', icon: <UserIcon color="#d97706" size={22} />, bg: '#fef3c7', textColor: '#d97706' }
          ].map((act, idx) => (
            <TouchableOpacity 
              key={idx} 
              style={[styles.quickActionBtn, { backgroundColor: act.bg }]}
              activeOpacity={0.8}
              onPress={() => {
                if (act.screen === 'QRCode') {
                  handleQrCodePress();
                } else {
                  onNavigateTo(act.screen);
                }
              }}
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
        <Text style={styles.sectionTitle}>Upcoming Job Request</Text>
        <TouchableOpacity onPress={() => onNavigateTo('Jobs')}>
          <Text style={styles.seeAllText}>View All</Text>
        </TouchableOpacity>
      </View>

      {isOnline ? (
        upcomingJobs.length > 0 ? upcomingJobs.map((job) => (
          <Card key={job._id || Math.random().toString()} style={styles.jobCard} onPress={() => {
            const formattedJob = {
              id: job._id,
              tag: 'Nearby',
              amount: getNetWorkerPayout(job),
              priorityFee: job.priorityFee || 0,
              serviceType: job.subcategory?.name || job.serviceName || 'General Service',
              address: job.address,
              eta: '15 mins',
              distance: '3.2 km',
              customerName: job.user?.name || 'Customer',
              customerPhone: job.user?.phone || job.user?.phoneNumber || '1234567890',
              duration: job.subcategory?.estimatedTime || '1 hr',
              notes: 'Please call when you reach the gate.',
              checklist: ['Verify customer name', 'Check equipment', 'Wear safety gear', 'Confirm service details', 'Clean up workspace'],
              rawBooking: job,
              status: job.status
            };
            onNavigateTo('JobDetails', { job: formattedJob });
          }}>
            <View style={styles.jobCardHeader}>
              <Badge label={job.status} type={job.status === 'Assigned' ? 'success' : 'warning'} />
              <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1, justifyContent: 'flex-end' }}>
                {(job.priorityFee || 0) > 0 ? (
                  <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginRight: 8, borderWidth: 1, borderColor: '#F59E0B', flexShrink: 1 }}>
                    <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#B45309' }} numberOfLines={1}>⚡ +₹{job.priorityFee} Tip</Text>
                  </View>
                ) : null}
                <Text style={styles.jobAmount}>₹{getNetWorkerPayout(job)}</Text>
              </View>
            </View>
            <Text style={styles.jobServiceTitle} numberOfLines={1}>{job.subcategory?.name || 'Service'}</Text>
            <View style={styles.jobDetailRow}>
              <MapPinIcon color={COLORS.textMuted} size={15} />
              <Text style={styles.jobDetailText} numberOfLines={1}>{job.address}</Text>
            </View>
            <View style={styles.jobFooterRow}>
              <Text style={[styles.jobFooterLeft, { flex: 1 }]} numberOfLines={1}>Customer: {job.user?.name || 'Customer'}</Text>
              <View style={[styles.jobFooterRight, { flexShrink: 1, marginLeft: 8 }]}>
                <Text style={styles.jobFooterEta} numberOfLines={1}>{job.date} - {job.time}</Text>
                <ChevronRightIcon color={COLORS.textSecondary} size={18} />
              </View>
            </View>
          </Card>
        )) : (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyCardTitle}>No Upcoming Jobs</Text>
            <Text style={styles.emptyCardSub}>Wait for new job assignments to appear here.</Text>
          </Card>
        )
      ) : (
        <Card style={styles.emptyCard}>
          <View style={{ marginBottom: 12 }}>
            <MoonIcon color={COLORS.textMuted} size={40} />
          </View>
          <Text style={styles.emptyCardTitle}>You are currently offline</Text>
          <Text style={styles.emptyCardSub}>Toggle "Online" at the top to view and accept customer requests.</Text>
        </Card>
      )}

      {/* 6. RECENT ACTIVITY LIST */}
      <Text style={styles.sectionTitle}>Recent Activity</Text>
      <Card style={styles.recentActivityCard}>
        {recentJobs.length > 0 ? recentJobs.map((job, idx) => (
          <View key={job._id} style={[styles.activityRow, idx < recentJobs.length - 1 ? styles.activityDivider : null]}>
            <View style={styles.activityLeft}>
              <View style={styles.activityDetails}>
                <Text style={styles.activityTitle}>{job.subcategory?.name || 'Service'}</Text>
                <Text style={styles.activityTime}>{job.date}</Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.activityAmount}>+₹{job.totalAmount || job.subcategory?.price || 500}</Text>
              <Text style={styles.activityStatus}>{job.status}</Text>
            </View>
          </View>
        )) : (
          <Text style={{ padding: 10, color: COLORS.textMuted, textAlign: 'center' }}>No recent activity.</Text>
        )}
      </Card>

      {/* QR Code Modal */}
      <Modal visible={showQrModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.qrModalContent}>
            <Text style={styles.qrModalTitle}>My Personal QR Code</Text>
            <Text style={styles.qrModalSub}>Show this to customers for payments or quick profile access.</Text>
            
            {worker?.qrCode ? (
              <Image source={{ uri: resolveImageUrl(worker.qrCode) }} style={styles.qrCodeImage} resizeMode="contain" />
            ) : null}

            <View style={styles.qrModalActions}>
              <TouchableOpacity style={styles.qrModalReplaceBtn} onPress={handlePickAndUploadQr} disabled={isUploadingQr}>
                <Text style={styles.qrModalReplaceBtnText}>{isUploadingQr ? 'Uploading...' : 'Replace QR Code'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.qrModalCloseBtn} onPress={() => setShowQrModal(false)}>
                <Text style={styles.qrModalCloseBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentContainer: {
    paddingBottom: 30,
  },
  gradientHeader: {
    paddingTop: 10,
    paddingBottom: 110,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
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
    color: '#a5f3fc',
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
    padding: 4,
  },
  headerBellBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ef4444',
    borderWidth: 1.5,
    borderColor: '#3b82f6',
  },
  mainContainer: {
    paddingHorizontal: 20,
    marginTop: -48,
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
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
    borderColor: 'rgba(16, 185, 129, 0.1)',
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
    color: '#10b981',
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
    width: '48%',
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
    marginBottom: 12,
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
    color: '#16a34a',
  },
  activityStatus: {
    fontSize: 9,
    color: COLORS.textMuted,
    marginTop: 1,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  qrModalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    alignItems: 'center',
  },
  qrModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  qrModalSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  qrCodeImage: {
    width: 250,
    height: 250,
    borderRadius: 12,
    marginBottom: 24,
    backgroundColor: '#f8f9fa',
  },
  qrModalActions: {
    width: '100%',
  },
  qrModalReplaceBtn: {
    backgroundColor: COLORS.primaryLight,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  qrModalReplaceBtnText: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: '700',
  },
  qrModalCloseBtn: {
    backgroundColor: COLORS.borderLight,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  qrModalCloseBtnText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
