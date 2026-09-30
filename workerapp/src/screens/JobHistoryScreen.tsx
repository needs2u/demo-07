import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity,
  Image,
  Alert
} from 'react-native';
import * as Print from 'expo-print';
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
import { getNetWorkerPayout } from '../lib/api';
import { useResponsive } from '../lib/useResponsive';

interface JobHistoryScreenProps {
  onNavigateTo: (screen: string) => void;
}

export const JobHistoryScreen: React.FC<JobHistoryScreenProps> = ({ onNavigateTo }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { bookings } = useWorkerStore(
    useShallow((state) => ({
      bookings: state.bookings,
    }))
  );
  const { tName } = useTranslation();
  const [activeTab, setActiveTab] = useState<'completed' | 'cancelled'>('completed');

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
      const totalDeductions = (Number(gstAmount) + Number(convenienceAmount) + Number(insuranceAmount) + Number(platformFeeAmount)).toFixed(2);
      const finalPayout = (total - Number(gstAmount) - Number(convenienceAmount) - Number(insuranceAmount) - Number(platformFeeAmount)).toFixed(2);
      
      const hasTracking = job.workerStartLat && job.lat;
      const mapUrl = hasTracking 
        ? `https://staticmap.openstreetmap.de/staticmap.php?center=${(job.workerStartLat + job.lat)/2},${(job.workerStartLng + job.lng)/2}&zoom=12&size=600x200&markers=${job.workerStartLat},${job.workerStartLng},lightblue-pushpin|${job.lat},${job.lng},red-pushpin`
        : '';
      
      const trackingHtml = hasTracking ? `
        <div style="margin-top: 20px; margin-bottom: 20px;">
          <img src="${mapUrl}" style="width: 100%; height: 150px; object-fit: cover; border-radius: 8px; border: 1px solid #ddd;" />
        </div>
        <div style="margin-bottom: 20px; font-size: 13px; display: flex; justify-content: space-between; background: #f8fafc; padding: 15px; border-radius: 8px;">
          <div style="width: 48%;">
            <span style="color: #666; font-size: 11px;">Start Location</span><br/>
            <strong>${job.workerStartAddress || 'Unknown Location'}</strong><br/>
            <span style="color: #666; font-size: 11px;">${job.startedAt ? new Date(job.startedAt).toLocaleString() : 'Time N/A'}</span>
          </div>
          <div style="width: 48%; text-align: right;">
            <span style="color: #666; font-size: 11px;">End Location (Customer)</span><br/>
            <strong>${typeof job.address === 'object' ? `${job.address.street || ''}, ${job.address.city || ''}` : job.address}</strong><br/>
            <span style="color: #666; font-size: 11px;">${job.completedAt ? new Date(job.completedAt).toLocaleString() : 'Time N/A'}</span>
          </div>
        </div>
      ` : '';

      const isCash = !job.paymentMethod || job.paymentMethod === 'Cash' || job.paymentMethod === 'COD';

      const htmlContent = `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
            <title>Partner Earnings - ${job._id}</title>
            <style>
              body { font-family: sans-serif; padding: 20px; color: #333; background: #fafafa; }
              .card { background: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
              h1 { color: #2CA01C; margin-bottom: 5px; font-size: 24px; }
              .header { border-bottom: 2px solid #eee; padding-bottom: 20px; margin-bottom: 20px; }
              .row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #eee; }
              .total { font-weight: bold; font-size: 1.2em; border-top: 2px solid #333; padding-top: 15px; margin-top: 15px; color: #2CA01C; }
              .deduction { color: #ef4444; }
              .settlement { background: ${isCash ? '#fef2f2' : '#ecfdf5'}; padding: 15px; border-radius: 8px; margin-top: 20px; text-align: center; font-weight: bold; color: ${isCash ? '#ef4444' : '#2CA01C'}; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="header">
                <h1>Earnings Statement</h1>
                <p style="color: #666; margin: 5px 0;">Job #${job._id.substring(0,8).toUpperCase()} • ${job.date}</p>
                <p style="color: #666; margin: 5px 0;">Partner: <strong>${job.worker?.name || 'Unassigned'}</strong></p>
              </div>
              
              ${trackingHtml}

              <h3 style="margin-top: 25px;">Earnings Breakdown</h3>
              <div class="row">
                <span>Base Rate (Amount Collected from Customer)</span>
                <span>₹${Number(total || 0).toFixed(2)}</span>
              </div>
              <div class="row deduction">
                <span>GST (${gstRate}%)</span>
                <span>- ₹${gstAmount}</span>
              </div>
              <div class="row deduction">
                <span>Convenience Fee (${convenienceRate}%)</span>
                <span>- ₹${convenienceAmount}</span>
              </div>
              ${Number(platformFeeAmount) > 0 ? `
              <div class="row deduction">
                <span>Platform Fee</span>
                <span>- ₹${platformFeeAmount}</span>
              </div>
              ` : ''}
              ${Number(insuranceAmount) > 0 ? `
              <div class="row deduction">
                <span>Insurance Fee Deduction</span>
                <span>- ₹${insuranceAmount}</span>
              </div>
              ` : ''}
              
              <div class="row total">
                <span>Net Earnings</span>
                <span>₹${finalPayout}</span>
              </div>
              
              <div class="settlement">
                ${isCash ? `Partner collected ₹${Number(total || 0).toFixed(2)} in cash. Please remit ₹${totalDeductions} to Needs2U.` : `Amount of ₹${finalPayout} has been credited to your wallet.`}
              </div>
            </div>
          </body>
        </html>
      `;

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
                  <Text style={styles.amountText}>₹{Number(getNetWorkerPayout(job) || 0).toFixed(2)}</Text>
                  <Text style={{ fontSize: 10, color: COLORS.textMuted, fontWeight: '600', marginBottom: 2 }}>
                    Gross Total: ₹{Number(job.totalAmount || job.amount || 0).toFixed(2)}
                  </Text>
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
    backgroundColor: '#FFFFFF',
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
