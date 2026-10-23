import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { COLORS } from '../theme/colors';
import { Card, Badge, Header } from '../components/UI';
import {
  CalendarIcon,
  MapPinIcon,
  UserIcon,
  BriefcaseIcon,
  ChevronRightIcon,
} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { getNetWorkerPayout, getCustomerTotal } from '../lib/api';
import { JobPrice } from '../components/JobPrice';
import { Job } from './JobScreens';
import { useResponsive } from '../lib/useResponsive';
import { calculateDistance, estimateEtaMinutes } from '../lib/distance';

const ACTIVE_STATUSES = ['Accepted', 'Enroute', 'Arrived', 'InProgress', 'PaymentPending'];

const badgeTypeForStatus = (status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' => {
  switch (status) {
    case 'Arrived':
    case 'PaymentPending':
      return 'warning';
    case 'InProgress':
      return 'success';
    case 'Accepted':
    case 'Enroute':
    default:
      return 'info';
  }
};

interface ActiveJobsScreenProps {
  onBack: () => void;
  onSelectJob: (job: Job) => void;
}

// Lists every booking the worker currently has in an active/accepted status
// (Accepted, Enroute, Arrived, InProgress, PaymentPending) — a worker can
// hold more than one of these at once (nothing on the backend or client
// prevents accepting a second job while one is already active), but until
// this screen existed there was no way to see or resume anything beyond
// whichever single booking happened to be loaded into App.tsx's activeJob
// state. Tapping a card here hands the full booking back to the caller
// (App.tsx), which sets it as the active job and opens the Jobs tab.
export const ActiveJobsScreen: React.FC<ActiveJobsScreenProps> = ({ onBack, onSelectJob }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { bookings, worker } = useWorkerStore(
    useShallow((state) => ({
      bookings: state.bookings,
      worker: state.worker,
    }))
  );
  const { tName } = useTranslation();

  const activeBookings = bookings.filter((b) => ACTIVE_STATUSES.includes(b.status));

  const handleSelect = (booking: any) => {
    const hasCoords = worker?.lat != null && worker?.lng != null && booking?.lat != null && booking?.lng != null;
    const distanceKm = hasCoords ? calculateDistance(worker!.lat!, worker!.lng!, booking.lat, booking.lng) : null;
    const formattedJob: Job = {
      id: booking._id || booking.id,
      tag: 'Assigned',
      amount: getNetWorkerPayout(booking),
      customerTotal: getCustomerTotal(booking),
      priorityFee: booking.priorityFee || 0,
      serviceType:
        tName(booking.subcategory?.id, booking.subcategory?.name || booking.serviceName || 'General Service') +
        (booking.subServicePreference ? ` - ${booking.subServicePreference}` : '') +
        ((booking.quantity || 1) > 1 ? ` × ${booking.quantity}` : ''),
      address:
        typeof booking.address === 'object'
          ? `${booking.address.street || ''}, ${booking.address.city || ''}`
          : booking.address || 'Customer Location',
      eta: distanceKm !== null ? `${estimateEtaMinutes(distanceKm)} mins` : '—',
      distance: distanceKm !== null ? `${distanceKm.toFixed(1)} km` : '—',
      customerName: booking.user?.name || 'Customer',
      // Was '1234567890' — the actual Call Customer button re-derives the
      // phone fresh and shows a real "not available" error instead of
      // dialing a fake number, so this field (currently unused elsewhere)
      // shouldn't carry a fake fallback that could mislead if ever read.
      customerPhone: booking.user?.phone || booking.user?.phoneNumber || '',
      duration: booking.subcategory?.estimatedTime || '1 hr',
      scheduledDate: booking.date || '',
      scheduledTime: booking.time || '',
      notes: booking.notes || '',
      checklist: ['Verify customer name', 'Check equipment', 'Wear safety gear', 'Confirm service details', 'Clean up workspace'],
      rawBooking: booking,
      status: booking.status,
    };
    onSelectJob(formattedJob);
  };

  return (
    <View style={styles.container}>
      <Header title="Active Jobs" onBack={onBack} />

      <ScrollView style={[styles.scroll, centerOnTablet]} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {activeBookings.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <BriefcaseIcon color={COLORS.textMuted} size={32} />
            </View>
            <Text style={styles.emptyTitle}>No Active Jobs</Text>
            <Text style={styles.emptySub}>Jobs you accept will show up here until they're completed.</Text>
          </View>
        ) : (
          activeBookings.map((job: any) => (
            <Card key={job._id || job.id} style={styles.jobCard} onPress={() => handleSelect(job)}>
              <View style={styles.jobHeader}>
                <View style={styles.jobTypeBox}>
                  <View>
                    <Text style={styles.jobTitle}>{tName(job.subcategory?.id, job.subcategory?.name || 'General Service')}</Text>
                    <Text style={styles.jobId}>ID: {(job._id || job.id || '').slice(-6).toUpperCase()}</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <JobPrice customerTotal={getCustomerTotal(job)} partnerEarns={getNetWorkerPayout(job)} priceStyle={[styles.amountText, { marginBottom: 0 }]} style={{ marginBottom: 6 }} />
                  <Badge label={job.status} type={badgeTypeForStatus(job.status)} />
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.jobDetails}>
                <View style={styles.detailRow}>
                  <UserIcon color={COLORS.textMuted} size={14} />
                  <Text style={styles.detailText}>{job.user?.name || 'Customer'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <MapPinIcon color={COLORS.textMuted} size={14} />
                  <Text style={styles.detailText} numberOfLines={1}>
                    {typeof job.address === 'object' ? `${job.address.street || ''}, ${job.address.city || ''}` : job.address}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <CalendarIcon color={COLORS.textMuted} size={14} />
                  <Text style={styles.detailText}>{job.date} • {job.time}</Text>
                </View>
              </View>

              <View style={styles.resumeRow}>
                <Text style={styles.resumeText}>Tap to resume</Text>
                <ChevronRightIcon color={COLORS.primaryDark} size={16} />
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F9FE',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 40,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  jobCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  jobHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  jobTypeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  jobTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  jobId: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  amountText: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 12,
  },
  jobDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginLeft: 8,
    flex: 1,
  },
  resumeRow: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginRight: 4,
  },
});
