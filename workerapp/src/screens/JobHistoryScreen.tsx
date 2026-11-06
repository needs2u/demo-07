import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl
} from 'react-native';
import * as Print from 'expo-print';
import { renderPrintDocument, PrintRow } from '../lib/printDocument';
import * as Sharing from 'expo-sharing';
import { COLORS } from '../theme/colors';
import { Card, Badge, Header } from '../components/UI';
import { 
  CalendarIcon,
  CheckCircleIcon,
  XCircleIcon,
  MapPinIcon,
  UserIcon,
  StarIcon
} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { getNetWorkerPayout, getCustomerTotal } from '../lib/api';
import { JobPrice } from '../components/JobPrice';
import { useResponsive } from '../lib/useResponsive';

interface JobHistoryScreenProps {
  onNavigateTo: (screen: string) => void;
}

export const JobHistoryScreen: React.FC<JobHistoryScreenProps> = ({ onNavigateTo }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { bookings, refreshWorker } = useWorkerStore(
    useShallow((state) => ({
      bookings: state.bookings,
      refreshWorker: state.refreshWorker,
    }))
  );
  const { tName } = useTranslation();
  const [activeTab, setActiveTab] = useState<'completed' | 'cancelled'>('completed');

  // History is read from the server each time it opens (and on pull down),
  // not only from the jobs this phone kept in memory: a job finished after
  // it had dropped out of that list (deliveries, mostly) never showed here.
  const [refreshing, setRefreshing] = useState(false);
  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshWorker();
    } finally {
      setRefreshing(false);
    }
  }, [refreshWorker]);
  useEffect(() => { reload(); }, [reload]);

  // Filter bookings to ONLY show past history (Completed, Cancelled, Rejected)
  const historyBookings = bookings.filter(b => 
    b.status === 'Completed' || b.status === 'Cancelled' || b.status === 'Rejected'
  );

  const completedBookings = historyBookings.filter(b => b.status === 'Completed');
  const cancelledBookings = historyBookings.filter(b => b.status === 'Cancelled' || b.status === 'Rejected');

  const displayBookings = activeTab === 'completed' ? completedBookings : cancelledBookings;

  const handleDownloadInvoice = async (job: any) => {
    try {
      const gstRate = job.subcategory?.gstRate ?? 18;
      const convenienceRate = job.subcategory?.convenienceRate ?? 10;
      const platformFeeRate = job.subcategory?.platformFee ?? 0;
      const total = job.totalAmount;
      const gstAmount = job.gstAmount !== undefined ? job.gstAmount.toFixed(2) : (total * (gstRate / 100)).toFixed(2);
      const convenienceAmount = job.convenienceFee !== undefined ? job.convenienceFee.toFixed(2) : (total * (convenienceRate / 100)).toFixed(2);
      const insuranceAmount = job.insuranceFee !== undefined ? job.insuranceFee.toFixed(2) : "0.00";
      const platformFeeAmount = job.platformFee !== undefined ? job.platformFee.toFixed(2) : (total * (platformFeeRate / 100)).toFixed(2);
      // The customer's payment-method charge (admin: Settings > Payments)
      // is kept by Needs2U.
      const paymentChargeAmount = (Number(job.paymentFee) || 0).toFixed(2);
      const totalDeductions = (Number(gstAmount) + Number(convenienceAmount) + Number(insuranceAmount) + Number(platformFeeAmount) + Number(paymentChargeAmount)).toFixed(2);
      const finalPayout = (total - Number(gstAmount) - Number(convenienceAmount) - Number(insuranceAmount) - Number(platformFeeAmount) - Number(paymentChargeAmount)).toFixed(2);
      
      const hasTracking = job.workerStartLat && job.lat;
      const tracking = hasTracking
        ? {
            mapUrl: `https://staticmap.openstreetmap.de/staticmap.php?center=${(job.workerStartLat + job.lat)/2},${(job.workerStartLng + job.lng)/2}&zoom=12&size=600x200&markers=${job.workerStartLat},${job.workerStartLng},lightblue-pushpin|${job.lat},${job.lng},red-pushpin`,
            start: {
              label: 'Start Location',
              address: job.workerStartAddress || 'Unknown Location',
              time: job.startedAt ? new Date(job.startedAt).toLocaleString() : 'Time N/A',
            },
            end: {
              label: 'End Location (Customer)',
              address: typeof job.address === 'object' ? `${job.address.street || ''}, ${job.address.city || ''}` : job.address,
              time: job.completedAt ? new Date(job.completedAt).toLocaleString() : 'Time N/A',
            },
          }
        : null;

      const isCash = !job.paymentMethod || job.paymentMethod === 'Cash' || job.paymentMethod === 'COD';
      // Cash with an advance the customer paid online while booking: only
      // the rest was collected in cash, and the advance is already with
      // Needs2U, so it comes off what is to be remitted.
      const advancePaid = job.paymentStatus === 'Advance Paid' ? Number(job.advanceAmount) || 0 : 0;
      const cashCollected = advancePaid > 0
        ? (job.payAfterService != null ? Number(job.payAfterService) || 0 : Math.max(0, total - advancePaid))
        : total;
      const toRemit = Math.max(0, Number(totalDeductions) - advancePaid).toFixed(2);

      const rows: PrintRow[] = [
        { label: 'Base Rate (Amount Collected from Customer)', amount: `₹${Number(total || 0).toFixed(2)}` },
        { label: 'Convenience Fee & GST', amount: `- ₹${(Number(convenienceAmount) + Number(gstAmount)).toFixed(2)}`, kind: 'deduction' },
      ];
      // Always listed, ₹0.00 included, so the statement shows no platform
      // fee was taken.
      rows.push(Number(platformFeeAmount) > 0
        ? { label: 'Platform Fee', amount: `- ₹${platformFeeAmount}`, kind: 'deduction' }
        : { label: 'Platform Fee', amount: '₹0.00' });
      if (Number(insuranceAmount) > 0) {
        rows.push({ label: 'Insurance Fee Deduction', amount: `- ₹${insuranceAmount}`, kind: 'deduction' });
      }
      if (Number(paymentChargeAmount) > 0) {
        rows.push({ label: 'Payment Charges', amount: `- ₹${paymentChargeAmount}`, kind: 'deduction' });
      }

      const jobRef = job._id.substring(0,8).toUpperCase();
      const htmlContent = renderPrintDocument({
        tone: 'statement',
        pageTitle: `Partner Earnings - ${job._id}`,
        heading: 'Earnings Statement',
        reference: `Job #${jobRef}`,
        meta: [
          ['Job ID', `#${jobRef}`],
          ['Date', job.date],
          ['Partner', job.worker?.name || 'Unassigned'],
          ['Service', job.subcategory?.name],
          ['Payment method', job.paymentMethod || 'Cash'],
        ],
        tracking,
        rowsTitle: 'Earnings Breakdown',
        rows,
        total: { label: 'Net Earnings', amount: `₹${finalPayout}` },
        note: {
          text: isCash
            ? advancePaid > 0
              ? `Customer paid ₹${advancePaid.toFixed(2)} online as an advance. Partner collected ₹${cashCollected.toFixed(2)} in cash. ${Number(toRemit) > 0 ? `Please remit ₹${toRemit} to Needs2U.` : 'Nothing to remit to Needs2U.'}`
              : `Partner collected ₹${Number(total || 0).toFixed(2)} in cash. Please remit ₹${totalDeductions} to Needs2U.`
            : `Amount of ₹${finalPayout} has been credited to your wallet.`,
          tone: isCash ? 'negative' : 'positive',
        },
        closingLine: 'Thank you for partnering with Needs2U!',
      });

      const { uri } = await Print.printToFileAsync({ html: htmlContent });
      
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(uri, {
          UTI: '.pdf',
          mimeType: 'application/pdf',
          dialogTitle: 'Download Invoice',
        });
      } else {
        Alert.alert('Success', `Invoice generated at: ${uri}`);
      }
    } catch (error) {
      console.error('PDF Error:', error);
      Alert.alert('Error', 'Failed to generate invoice.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <Header
        title="Service History"
        onBack={() => onNavigateTo('Profile')}
      />

      {/* Tabs */}
      <View style={[styles.tabContainer, centerOnTablet]}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'completed' && styles.tabBtnActive]}
          onPress={() => setActiveTab('completed')}
        >
          <Text style={[styles.tabText, activeTab === 'completed' && styles.tabTextActive]}>
            Completed ({completedBookings.length})
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'cancelled' && styles.tabBtnActive]}
          onPress={() => setActiveTab('cancelled')}
        >
          <Text style={[styles.tabText, activeTab === 'cancelled' && styles.tabTextActive]}>
            Cancelled ({cancelledBookings.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={[styles.scroll, centerOnTablet]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={COLORS.primary} colors={[COLORS.primary]} />}
      >
        {displayBookings.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              {activeTab === 'completed' ? (
                <CheckCircleIcon color={COLORS.textMuted} size={32} />
              ) : (
                <XCircleIcon color={COLORS.textMuted} size={32} />
              )}
            </View>
            <Text style={styles.emptyTitle}>No {activeTab} jobs yet</Text>
            <Text style={styles.emptySub}>Your service history will appear here once jobs are finalized.</Text>
          </View>
        ) : (
          displayBookings.map((job) => (
            <Card key={job._id} style={styles.jobCard}>
              <View style={styles.jobHeader}>
                <View style={styles.jobTypeBox}>
                  <View>
                    <Text style={styles.jobTitle}>{tName(job.subcategory?.id, job.subcategory?.name || 'General Service')}</Text>
                    <Text style={styles.jobId}>ID: {job._id.slice(-6).toUpperCase()}</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <JobPrice customerTotal={getCustomerTotal(job)} partnerEarns={getNetWorkerPayout(job)} priceStyle={[styles.amountText, { marginBottom: 0 }]} style={{ marginBottom: 6 }} />
                  <Badge 
                    label={job.status} 
                    type={job.status === 'Completed' ? 'success' : 'danger'} 
                  />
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
                  <Text style={styles.detailText} numberOfLines={1}>{job.address}</Text>
                </View>
                <View style={styles.detailRow}>
                  <CalendarIcon color={COLORS.textMuted} size={14} />
                  <Text style={styles.detailText}>{job.date} • {job.time}</Text>
                </View>
              </View>

              {job.status === 'Completed' && job.rating && (
                <View style={styles.ratingBox}>
                  <View style={styles.ratingStars}>
                    <StarIcon color={COLORS.warning} size={14} />
                    <Text style={styles.ratingScore}>{Number(job.rating || 0).toFixed(1)} Rating</Text>
                  </View>
                  {job.review && (
                    <Text style={styles.ratingReview} numberOfLines={2}>"{job.review}"</Text>
                  )}
                </View>
              )}

              {job.status === 'Cancelled' && job.cancelReason && (
                <View style={styles.cancelReasonBox}>
                  <View style={styles.ratingStars}>
                    <XCircleIcon color={COLORS.danger} size={14} />
                    <Text style={styles.cancelReasonLabel}>Cancellation Reason</Text>
                  </View>
                  <Text style={styles.cancelReasonText} numberOfLines={3}>{job.cancelReason}</Text>
                </View>
              )}

              {job.status === 'Completed' && (
                <TouchableOpacity 
                  style={{ marginTop: 12, paddingVertical: 10, backgroundColor: COLORS.surface, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: COLORS.borderLight }}
                  onPress={() => handleDownloadInvoice(job)}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.primaryDark }}>Download Invoice (PDF)</Text>
                </TouchableOpacity>
              )}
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
  tabContainer: {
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
  ratingBox: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#fff9e6', // light yellow
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ffedb3',
  },
  ratingStars: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  ratingScore: {
    fontSize: 13,
    fontWeight: '800',
    color: '#b38600',
    marginLeft: 6,
  },
  ratingReview: {
    fontSize: 12,
    color: '#cc9900',
    fontStyle: 'italic',
  },
  cancelReasonBox: {
    marginTop: 12,
    padding: 12,
    backgroundColor: COLORS.dangerLight,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.danger + '40',
  },
  cancelReasonLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.danger,
    marginLeft: 6,
  },
  cancelReasonText: {
    fontSize: 12,
    color: COLORS.danger,
    marginTop: 4,
  }
});
