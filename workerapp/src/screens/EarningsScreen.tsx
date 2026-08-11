import React, { useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  TextInput, 
  Dimensions,
  RefreshControl
} from 'react-native';
import { COLORS } from '../theme/colors';
import { Card, Button, Badge } from '../components/UI';
import { ShieldIcon, CheckCircleIcon } from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { getWorkerEarnings } from '../lib/api';

const { width } = Dimensions.get('window');

interface EarningsScreenProps {
  onNavigateTo: (screen: string) => void;
}

export const EarningsScreen: React.FC<EarningsScreenProps> = ({ onNavigateTo }) => {
  const { worker, bookings, refreshWorker } = useWorkerStore();

  const completedBookings = bookings.filter(b => b.status === 'Completed');
  

  const totalEarnings = completedBookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);

  const [activeTab, setActiveTab] = useState<'overview' | 'wallet' | 'transactions'>('overview');
  
  // Wallet Interaction State
  const [withdrawAmount, setWithdrawAmount] = useState('500');
  const [withdrawSuccess, setWithdrawSuccess] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  
  const [walletBalance, setWalletBalance] = useState(0);
  const [transactions, setTransactions] = useState<any[]>([]);

  React.useEffect(() => {
    if (worker?._id) {
      getWorkerEarnings(worker._id).then((data) => {
        setWalletBalance(data.walletBalance || 0);
        setTransactions(data.transactions || []);
      }).catch(err => console.log('Error fetching earnings:', err));
    }
  }, [worker?._id]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    if (worker?._id) {
      try {
        const data = await getWorkerEarnings(worker._id);
        setWalletBalance(data.walletBalance || 0);
        setTransactions(data.transactions || []);
      } catch (err) {
        console.log('Error refreshing earnings:', err);
      }
    }
    setRefreshing(false);
  }, [refreshWorker, worker?._id]);

  const earningsPeriod = [
    { label: "Today's Payout", val: `₹${totalEarnings}`, jobs: `${completedBookings.length} Jobs`, bg: COLORS.primaryLight, border: COLORS.primary },
    { label: "This Week", val: `₹${totalEarnings}`, jobs: `${completedBookings.length} Jobs`, bg: '#EFF6FF', border: '#083281' },
    { label: "This Month", val: `₹${totalEarnings}`, jobs: `${completedBookings.length} Jobs`, bg: '#FEF3C7', border: '#F59E0B' },
    { label: "Lifetime Earnings", val: `₹${totalEarnings}`, jobs: `${completedBookings.length} Jobs`, bg: '#F5F5F7', border: COLORS.textMuted },
  ];

  const handleWithdraw = () => {
    const amt = parseFloat(withdrawAmount) || 0;
    if (amt <= 0 || amt > walletBalance) {
      alert("Invalid withdrawal amount!");
      return;
    }
    setIsWithdrawing(true);
    setTimeout(() => {
      setIsWithdrawing(false);
      setWalletBalance(prev => prev - amt);
      setWithdrawSuccess(true);
      setTimeout(() => setWithdrawSuccess(false), 3000);
    }, 1500);
  };

  return (
    <View style={styles.container}>
      {/* Tab Controller Headers */}
      <View style={styles.tabHeader}>
        {[
          { id: 'overview' as const, label: 'Earnings Summary' },
          { id: 'wallet' as const, label: 'Wallet Hub' },
          { id: 'transactions' as const, label: 'Transactions' }
        ].map(tab => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tabBtn, activeTab === tab.id ? styles.tabBtnActive : null]}
            onPress={() => {
              setActiveTab(tab.id);
              setWithdrawSuccess(false);
            }}
          >
            <Text style={[styles.tabText, activeTab === tab.id ? styles.tabTextActive : null]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ==========================================
          TAB 1: EARNINGS SUMMARY OVERVIEW
          ========================================== */}
      {activeTab === 'overview' && (
        <ScrollView 
          style={styles.scroll} 
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          
          <View style={styles.metricsGrid}>
            {earningsPeriod.map((p, idx) => (
              <Card key={idx} style={[styles.metricCard, { backgroundColor: p.bg, borderColor: p.border, borderWidth: 1 }]}>
                <Text style={styles.metricLabel}>{p.label}</Text>
                <Text style={styles.metricVal}>{p.val}</Text>
                <Text style={styles.metricJobs}>{p.jobs}</Text>
              </Card>
            ))}
          </View>

          {/* Graphical Mockup Chart using flex boxes */}
          <Text style={styles.sectionTitle}>Weekly Earnings Analytics</Text>
          <Card style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <Text style={styles.chartSub}>Weekly Payouts Distribution</Text>
              <Text style={styles.chartHeaderTotal}>Avg. ₹0 / Day</Text>
            </View>
            <View style={styles.barChartContainer}>
              {[
                { day: 'Mon', val: 10, amt: '₹0' },
                { day: 'Tue', val: 10, amt: '₹0' },
                { day: 'Wed', val: 10, amt: '₹0' },
                { day: 'Thu', val: 50, amt: `₹${totalEarnings}`, active: true },
                { day: 'Fri', val: 10, amt: '₹0' },
                { day: 'Sat', val: 10, amt: '₹0' },
                { day: 'Sun', val: 10, amt: '₹0' }
              ].map((bar, idx) => (
                <View key={idx} style={styles.barCol}>
                  <Text style={styles.barAmtText}>{bar.amt}</Text>
                  <View style={[
                    styles.barFill, 
                    { height: bar.val },
                    bar.active ? styles.barFillActive : null
                  ]} />
                  <Text style={styles.barLabel}>{bar.day}</Text>
                </View>
              ))}
            </View>
          </Card>

          {/* Job analytics list */}
          <Text style={styles.sectionTitle}>Job Performance Metrics</Text>
          <Card style={styles.analyticsCard}>
            {[
              { label: 'Platform Commission (0%)', val: '₹0', sub: 'Zero onboarding cost!' },
              { label: 'Convenience Bonuses', val: '₹0', sub: 'Calculated this week' },
              { label: 'Rain Hour Incentives', val: '₹0', sub: 'Added for active monsoon runs' },
              { label: 'Job Acceptance Rate', val: '100%', sub: 'Target: >90%' }
            ].map((item, idx) => (
              <View key={idx} style={[styles.analyticsRow, idx < 3 ? styles.analyticsDivider : null]}>
                <View>
                  <Text style={styles.analyticsLabelText}>{item.label}</Text>
                  <Text style={styles.analyticsSubText}>{item.sub}</Text>
                </View>
                <Text style={styles.analyticsValText}>{item.val}</Text>
              </View>
            ))}
          </Card>

        </ScrollView>
      )}

      {/* ==========================================
          TAB 2: WALLET HUB (BANK WITHDRAWALS)
          ========================================== */}
      {activeTab === 'wallet' && (
        <ScrollView 
          style={styles.scroll} 
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          <Card style={styles.walletHeaderCard}>
            <Text style={styles.walletLabel}>AVAILABLE WALLET BALANCE</Text>
            <Text style={styles.walletBalanceVal}>₹{walletBalance.toFixed(2)}</Text>
            <View style={styles.walletGrid}>
              <View>
                <Text style={styles.walletGridLabel}>PENDING SETTLEMENTS</Text>
                <Text style={styles.walletGridVal}>₹0.00</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.walletGridLabel}>CONNECTED BANK</Text>
                <Text style={styles.walletGridVal}>SBI (***7291)</Text>
              </View>
            </View>
          </Card>

          {/* Withdrawal Interactive Simulator */}
          <Card style={styles.withdrawCard}>
            <Text style={styles.withdrawHeading}>Transfer to Bank Account</Text>
            <Text style={styles.withdrawSub}>Funds are instantly transferred to your SBI account.</Text>

            <View style={styles.withdrawInputRow}>
              <Text style={styles.currencySymbol}>₹</Text>
              <TextInput
                style={styles.withdrawInput}
                keyboardType="number-pad"
                value={withdrawAmount}
                onChangeText={setWithdrawAmount}
                placeholder="Enter amount"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            {withdrawSuccess ? (
              <View style={styles.payoutSuccessBanner}>
                <CheckCircleIcon color={COLORS.primaryDark} size={20} />
                <View style={{ width: 8 }} />
                <Text style={styles.payoutSuccessText}>
                  Withdrawal Successful! ₹{withdrawAmount} sent to bank.
                </Text>
              </View>
            ) : null}

            <Button
              title={isWithdrawing ? "Processing..." : "Transfer Instantly"}
              onPress={handleWithdraw}
              variant="primary"
              size="lg"
              loading={isWithdrawing}
              style={{ width: '100%', marginTop: 14 }}
            />
          </Card>

          <Card style={styles.summaryBox}>
            <Text style={styles.summaryBoxLabel}>Completed Jobs</Text>
            <Text style={styles.summaryBoxVal}>{completedBookings.length}</Text>
          </Card>

          <Card style={styles.walletSafetyCard}>
            <ShieldIcon color={COLORS.textSecondary} size={24} />
            <View style={{ width: 10 }} />
            <Text style={styles.walletSafetyText}>
              Needs2U Partner Shield: 100% direct bank payout integration with bank authorization protocols.
            </Text>
          </Card>
        </ScrollView>
      )}

      {/* ==========================================
          TAB 3: TRANSACTION HISTORY
          ========================================== */}
      {activeTab === 'transactions' && (
        <ScrollView 
          style={styles.scroll} 
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          <Text style={styles.screenHeading}>Transaction History</Text>
          <Text style={styles.screenSub}>Full payout and withdrawal records</Text>

          <View style={styles.txListContainer}>
          {transactions.length > 0 ? transactions.map((tx) => (
            <Card key={tx.id} style={styles.txCard}>
              <View style={styles.txHeader}>
                <View>
                  <Text style={styles.txDesc}>{tx.description}</Text>
                  <Text style={styles.txDate}>{tx.date}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                <Text style={[
                  styles.txAmount,
                  { color: tx.type === 'earning' ? COLORS.success : COLORS.textPrimary }
                ]}>
                  {tx.type === 'earning' ? '+' : '-'}₹{tx.amount}
                </Text>
                <Badge 
                    label={tx.status} 
                    type={tx.status === 'Completed' ? 'success' : tx.status === 'Pending' ? 'warning' : 'danger'} 
                  />
              </View>
              </View>
            </Card>
          )) : (
            <Text style={{ padding: 20, textAlign: 'center', color: COLORS.textMuted }}>No earnings yet.</Text>
          )}
          </View>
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
    marginTop: 18,
    marginBottom: 8,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 12,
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

  // Tab 1: Overview Styles
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  metricCard: {
    width: '48%',
    padding: 14,
    borderRadius: 14,
    marginVertical: 4,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  metricVal: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 6,
  },
  metricJobs: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 4,
    fontWeight: '600',
  },

  // Chart Styling (Pure Views)
  chartCard: {
    padding: 16,
    borderRadius: 16,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  chartSub: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  chartHeaderTotal: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  barChartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 160,
    paddingBottom: 10,
  },
  barCol: {
    alignItems: 'center',
    width: '12%',
  },
  barAmtText: {
    fontSize: 7,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  barFill: {
    width: 14,
    backgroundColor: COLORS.border,
    borderRadius: 4,
  },
  barFillActive: {
    backgroundColor: COLORS.primary,
  },
  barLabel: {
    fontSize: 9,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 6,
  },

  // Analytics List
  analyticsCard: {
    padding: 14,
    borderRadius: 16,
  },
  analyticsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  analyticsDivider: {
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
  },
  analyticsLabelText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  analyticsSubText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  analyticsValText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },

  // Tab 2: Wallet Styles
  walletHeaderCard: {
    padding: 20,
    backgroundColor: COLORS.secondary,
    borderRadius: 18,
    alignItems: 'center',
  },
  walletLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 1,
  },
  walletBalanceVal: {
    fontSize: 34,
    fontWeight: '900',
    color: COLORS.textOnPrimary,
    marginTop: 6,
  },
  walletGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingTop: 14,
    marginTop: 16,
  },
  walletGridLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  walletGridVal: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
    marginTop: 2,
  },
  withdrawCard: {
    padding: 20,
    borderRadius: 16,
    marginVertical: 12,
  },
  withdrawHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  withdrawSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  withdrawInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderColor: COLORS.primary,
    paddingBottom: 6,
    width: '80%',
    alignSelf: 'center',
    marginVertical: 10,
  },
  currencySymbol: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginRight: 6,
  },
  withdrawInput: {
    flex: 1,
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.textPrimary,
    padding: 0,
  },
  payoutSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    padding: 10,
    borderRadius: 8,
    marginVertical: 10,
    width: '100%',
  },
  payoutSuccessText: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  walletSafetyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    marginBottom: 20,
  },
  walletSafetyText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
    flex: 1,
    lineHeight: 16,
  },

  // Tab 3: Transaction List
  txCard: {
    padding: 14,
    borderRadius: 14,
    marginVertical: 6,
  },
  txHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  txDesc: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  txDate: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  txAmount: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  txCreditColor: {
    color: COLORS.primaryDark,
  },
  txDebitColor: {
    color: COLORS.danger,
  },
  txBookingMeta: {
    fontSize: 10,
    color: COLORS.textMuted,
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    paddingTop: 8,
    marginTop: 8,
  },
  summaryBox: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: COLORS.primaryLight,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryBoxLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  summaryBoxVal: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  txListContainer: {
    marginTop: 10,
  },
});
