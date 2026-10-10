import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { COLORS } from '../theme/colors';
import { Card, Badge, SheetTop } from '../components/UI';
import { ShieldIcon, BuildingIcon, ChevronRightIcon, CheckCircleIcon } from '../components/CustomIcons';
import { ChevronLeftIcon } from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useResponsive } from '../lib/useResponsive';
import { getWorkerKyc, getWorkerBankInfo, getWorkerVehicles } from '../lib/api';

interface ApplicationStatusScreenProps {
  onBack: () => void;
  onNavigateTo: (screen: string) => void;
}

// Admin approves KYC, Bank, and Vehicle as one combined "application" (see
// admin1's "Approve Application" action) — but a worker previously had no
// single place showing all three together; they had to open Profile > KYC,
// then separately Profile > Bank, then separately Vehicles, to piece
// together their overall status. This screen shows all of it in one place.
export const ApplicationStatusScreen: React.FC<ApplicationStatusScreenProps> = ({ onBack, onNavigateTo }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
    }))
  );

  // Was reading worker.kyc / worker.bankInfo straight off the general
  // worker record — that record's own GET route (workers.ts's GET /:id) is
  // deliberately public (the customer app browses workers with no login),
  // and only includes the real kyc/bankInfo objects when it can verify the
  // caller's own token matches this exact worker id; any mismatch (a stale
  // token, a timing race before the token was set, an id format drift)
  // silently returns the public-safe version instead — worker.kyc and
  // worker.bankInfo just come back undefined, with no error, and this
  // screen showed "Not Submitted" for a worker who really had submitted
  // everything. KycScreen and BankInfoScreen never had this problem because
  // they've always fetched from their own dedicated, mandatorily-
  // authenticated endpoints (a hard 401/403 on any mismatch, not a silent
  // downgrade) — fetching the exact same way here guarantees this screen's
  // fields can never disagree with what those screens themselves show.
  const [kyc, setKyc] = React.useState<{ status?: string; rejectionReason?: string } | null>(null);
  const [bankInfo, setBankInfo] = React.useState<{ status?: string; rejectionReason?: string } | null>(null);
  const [vehicles, setVehicles] = React.useState<{ status?: string; rejectionReason?: string }[]>([]);
  const [loading, setLoading] = React.useState(true);

  const loadStatus = React.useCallback(async () => {
    if (!worker?._id) return;
    const [kycData, bankData, vehiclesData] = await Promise.all([
      getWorkerKyc(worker._id).catch(() => null),
      getWorkerBankInfo(worker._id).catch(() => null),
      getWorkerVehicles(worker._id).catch(() => []),
    ]);
    setKyc(kycData);
    setBankInfo(bankData);
    setVehicles(vehiclesData || []);
  }, [worker?._id]);

  React.useEffect(() => {
    setLoading(true);
    loadStatus().finally(() => setLoading(false));
  }, [loadStatus]);

  const [refreshing, setRefreshing] = React.useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([useWorkerStore.getState().refreshWorker(), loadStatus()]);
    setRefreshing(false);
  };

  const kycStatus = kyc?.status || 'Not Submitted';
  const bankStatus = bankInfo?.status || 'Not Submitted';
  const vehicle = vehicles?.[0];
  const vehicleStatus = vehicle?.status || null; // null = worker has no vehicle at all (not every worker needs one)

  const sections: Array<{
    key: string;
    title: string;
    status: string;
    reason?: string;
    icon: React.ReactNode;
    screen: string;
  }> = [
    {
      key: 'kyc',
      title: 'Identity (KYC)',
      status: kycStatus,
      reason: kyc?.rejectionReason,
      icon: <ShieldIcon color={COLORS.primary} size={22} />,
      screen: 'Kyc',
    },
    {
      key: 'bank',
      title: 'Bank Settlement Info',
      status: bankStatus,
      reason: bankInfo?.rejectionReason,
      icon: <BuildingIcon color={COLORS.primary} size={22} />,
      screen: 'BankInfo',
    },
  ];
  if (vehicleStatus) {
    sections.push({
      key: 'vehicle',
      title: 'Vehicle Verification',
      status: vehicleStatus === 'Approved' ? 'Verified' : vehicleStatus,
      reason: vehicle?.rejectionReason,
      icon: <ShieldIcon color={COLORS.primary} size={22} />,
      screen: 'Vehicles',
    });
  }

  const allVerified = sections.every((s) => s.status === 'Verified');
  const anyRejected = sections.some((s) => s.status === 'Rejected');

  const getStatusBadgeType = (status: string): 'success' | 'warning' | 'danger' | 'neutral' => {
    if (status === 'Verified') return 'success';
    if (status === 'Rejected') return 'danger';
    if (status === 'Not Submitted') return 'neutral';
    return 'warning';
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, centerOnTablet]}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ChevronLeftIcon color="#FFFFFF" size={24} strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Application Status</Text>
        <View style={{ width: 40 }} />
      </View>
      <SheetTop />

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: COLORS.textMuted, fontSize: 13 }}>Loading application status...</Text>
        </View>
      ) : (
      <ScrollView
        style={[styles.scroll, centerOnTablet]}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
      >
        <Card style={[
          styles.overallBanner,
          allVerified ? styles.bannerVerified : anyRejected ? styles.bannerRejected : styles.bannerPending,
        ]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {allVerified ? (
              <CheckCircleIcon color={COLORS.success} size={28} />
            ) : (
              <ShieldIcon color={anyRejected ? COLORS.danger : COLORS.warning} size={28} />
            )}
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={styles.overallTitle}>
                {allVerified ? 'Application Approved' : anyRejected ? 'Action Needed' : 'Application Under Review'}
              </Text>
              <Text style={styles.overallDesc}>
                {allVerified
                  ? 'All sections of your application are verified.'
                  : anyRejected
                  ? 'One or more sections were rejected — review and resubmit below.'
                  : "Our team is reviewing your submitted details. This usually takes 24-48 hours."}
              </Text>
            </View>
          </View>
        </Card>

        {sections.map((s) => (
          <TouchableOpacity key={s.key} onPress={() => onNavigateTo(s.screen)} activeOpacity={0.8}>
            <Card style={styles.sectionCard}>
              <View style={styles.sectionRow}>
                <View style={styles.sectionIconBox}>{s.icon}</View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.sectionTitle}>{s.title}</Text>
                  {s.status === 'Rejected' && s.reason ? (
                    <Text style={styles.sectionReason} numberOfLines={2}>{s.reason}</Text>
                  ) : (
                    <Text style={styles.sectionSub}>
                      {s.status === 'Verified' ? 'Verified' : s.status === 'Not Submitted' ? 'Not submitted yet' : 'Waiting on admin review'}
                    </Text>
                  )}
                </View>
                <Badge label={s.status} type={getStatusBadgeType(s.status)} style={{ marginRight: 8 }} />
                <ChevronRightIcon color={COLORS.textMuted} size={16} />
              </View>
            </Card>
          </TouchableOpacity>
        ))}
      </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F6F9FE' },
  header: {
    backgroundColor: '#0B2A6F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: { width: 40, height: 40, alignItems: 'flex-start', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', flex: 1, marginLeft: 4 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },
  overallBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    marginBottom: 16,
  },
  bannerVerified: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  bannerPending: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  bannerRejected: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  overallTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  overallDesc: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 3, lineHeight: 17 },
  sectionCard: { padding: 14, borderRadius: 16, marginBottom: 12 },
  sectionRow: { flexDirection: 'row', alignItems: 'center' },
  sectionIconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  sectionSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  sectionReason: { fontSize: 12, color: COLORS.danger, marginTop: 2, fontWeight: '600' },
});

export default ApplicationStatusScreen;
