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
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme/colors';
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
import { updateWorkerAvailability, updateWorkerProfile, uploadImage, resolveImageUrl } from '../lib/api';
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
          'Please enable location services in your device settings so you can navigate to customer locations.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() }
          ]
        );
      }
    })();
  }, []);

  // Socket listener is now handled globally in App.tsx

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);

  const handleToggleOnline = async () => {
    if (!worker) {
      alert("Worker profile not loaded yet.");
      return;
    }
    try {
      const newStatus = !isOnline;
      await updateWorkerAvailability(worker._id, newStatus);
      setOnlineStatus(newStatus);
    } catch (error: any) {
      alert("Error toggling online status: " + (error?.response?.data?.message || error.message));
      console.error('Error toggling online status:', error);
    }
  };

  // Filter bookings based on status
  const upcomingJobs = bookings.filter(b => b.status === 'Pending' || b.status === 'Assigned' || b.status === 'Accepted').slice(0, 2);
  const recentJobs = bookings.filter(b => b.status === 'Completed').slice(0, 3);
  const activeJob = bookings.find(b => ['En Route', 'In Progress'].includes(b.status));

  // QR Code State
  const [showQrModal, setShowQrModal] = useState(false);
  const [isUploadingQr, setIsUploadingQr] = useState(false);

  const handlePickAndUploadQr = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permissionResult.granted === false) {
        alert("Permission to access camera roll is required!");
        return;
      }

      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!pickerResult.canceled && pickerResult.assets && pickerResult.assets.length > 0) {
        setIsUploadingQr(true);
        const imageUri = pickerResult.assets[0].uri;
        const uploadedUrl = await uploadImage(imageUri);
        
        if (worker?._id) {
          await updateWorkerProfile(worker._id, { qrCode: uploadedUrl });
          await refreshWorker();
        }
      }
    } catch (error: any) {
      console.error("Error uploading QR code. Message:", error?.message, "Stack:", error?.stack);
      alert("Failed to upload QR code.");
    } finally {
      setIsUploadingQr(false);
    }
  };

  const handleQrCodePress = () => {
    if (worker?.qrCode) {
      setShowQrModal(true);
    } else {
      handlePickAndUploadQr();
    }
  };

  const stats = [
    { label: "Jobs Completed", value: `${worker?.completedJobs || 0} Jobs`, icon: <CheckCircleIcon color={COLORS.primaryDark} size={18} />, color: COLORS.primaryDark },
    { label: "Rating", value: `${worker?.rating?.toFixed(1) || 0}`, icon: <StarIcon color={COLORS.warning} size={18} />, color: COLORS.warning },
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
        colors={['#3b82f6', '#06b6d4']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientHeader}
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
              {worker?.avatar && (worker.avatar.startsWith('http') || worker.avatar.startsWith('file') || worker.avatar.includes('/uploads/')) ? (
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
              amount: activeJob.totalAmount || activeJob.subcategory?.price || 500,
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
          <Card key={idx} style={styles.statCard}>
            <View style={styles.statHeader}>
              {s.icon}
              <Text style={styles.statLabel} numberOfLines={1}>{s.label}</Text>
            </View>
            <Text style={styles.statValue}>{s.value}</Text>
          </Card>
        ))}
      </View>

      {/* 4. QUICK ACTIONS GRID */}
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.quickActionRow}>
        {[
          { label: 'My QR Code', screen: 'QRCode', icon: <QrCodeIcon color={COLORS.primary} size={22} />, bg: COLORS.primaryLight },
          { label: 'My Wallet', screen: 'Wallet', icon: <WalletIcon color="#083281" size={22} />, bg: '#EFF6FF' },
          { label: 'Earnings Details', screen: 'Earnings', icon: <BarChartIcon color="#EF4444" size={22} />, bg: '#FEE2E2' },
          { label: 'Manage Profile', screen: 'Profile', icon: <UserIcon color="#F59E0B" size={22} />, bg: '#FEF3C7' }
        ].map((act, idx) => (
          <TouchableOpacity 
            key={idx} 
            style={styles.quickActionBtn}
            onPress={() => {
              if (act.screen === 'QRCode') {
                handleQrCodePress();
              } else {
                onNavigateTo(act.screen);
              }
            }}
          >
            <View style={[styles.quickActionIconWrapper, { backgroundColor: act.bg }]}>
              {act.icon}
            </View>
            <Text style={styles.quickActionLabel}>{act.label}</Text>
          </TouchableOpacity>
        ))}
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
              amount: job.totalAmount || job.subcategory?.price || 500,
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
                <Text style={styles.jobAmount}>₹{job.totalAmount || job.subcategory?.price || 500}</Text>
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
              <View style={styles.activityIconCircle}>
                <WrenchIcon color={COLORS.textSecondary} size={20} />
              </View>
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
    marginBottom: 10,
  },
  statCard: {
    width: '48%',
    padding: 12,
    borderRadius: 14,
    marginVertical: 4,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statEmoji: {
    fontSize: 18,
    marginRight: 6,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    flex: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },

  // Quick Actions
  quickActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  quickActionBtn: {
    width: '23%',
    alignItems: 'center',
  },
  quickActionIconWrapper: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
  },
  quickActionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textAlign: 'center',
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
    color: COLORS.primaryDark,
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
