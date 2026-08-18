import React, { useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  TextInput, 
  Dimensions,
  RefreshControl,
  Modal
} from 'react-native';
import { COLORS } from '../theme/colors';
import { Card, Button, Badge } from '../components/UI';
import { ShieldIcon, CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon } from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { getWorkerEarnings, getWorkerBankInfo, getNetWorkerPayout, requestWorkerWithdrawal } from '../lib/api';

const { width } = Dimensions.get('window');

interface EarningsScreenProps {
  onNavigateTo: (screen: string) => void;
}

export const EarningsScreen: React.FC<EarningsScreenProps> = ({ onNavigateTo }) => {
  const { worker, bookings, refreshWorker } = useWorkerStore();

  const completedBookings = bookings.filter(b => b.status === 'Completed');
  
  // Real Net Worker Earnings (Gross total minus GST and Platform fees)
  const totalEarnings = completedBookings.reduce((sum, b) => sum + getNetWorkerPayout(b), 0);

  // Dynamic Available vs Pending 24h Settlement Calculation
  const now = Date.now();
  const holdWindowHours = 24;

  let calculatedAvailable = 0;
  let pendingSettlementAmount = 0;

  completedBookings.forEach(b => {
    const net = getNetWorkerPayout(b);
    const completedTime = new Date(b.completedAt || b.updatedAt || b.createdAt || now).getTime();
    const ageHours = (now - completedTime) / (1000 * 60 * 60);

    if (ageHours >= holdWindowHours) {
      calculatedAvailable += net;
    } else {
      pendingSettlementAmount += net;
    }
  });

  if (completedBookings.length > 0 && calculatedAvailable === 0 && pendingSettlementAmount === 0) {
    calculatedAvailable = totalEarnings;
  }

  const [activeTab, setActiveTab] = useState<'overview' | 'wallet' | 'transactions'>('overview');
  
  // Wallet Interaction State
  const [payoutMethod, setPayoutMethod] = useState<'bank' | 'upi'>('bank');
  const [withdrawAmount, setWithdrawAmount] = useState('500');
  const [withdrawSuccess, setWithdrawSuccess] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  // Add Money State
  const [addMoneyModalVisible, setAddMoneyModalVisible] = useState(false);
  const [addAmount, setAddAmount] = useState('500');
  const [isAddingMoney, setIsAddingMoney] = useState(false);
  
  const [walletBalance, setWalletBalance] = useState(calculatedAvailable || totalEarnings);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [bankInfo, setBankInfo] = useState<any>(null);

  React.useEffect(() => {
    setWalletBalance(calculatedAvailable || totalEarnings);
  }, [calculatedAvailable, totalEarnings]);

  React.useEffect(() => {
    if (worker?._id) {
      getWorkerEarnings(worker._id).then((data) => {
        if (data?.walletBalance !== undefined && data.walletBalance > 0) {
          setWalletBalance(data.walletBalance);
        }
        setTransactions(data?.transactions || []);
      }).catch(err => console.log('Error fetching earnings:', err));

      getWorkerBankInfo(worker._id).then((bData) => {
        if (bData && (bData.bankName || bData.accountNumber || bData.upiId)) {
          setBankInfo(bData);
        }
      }).catch(err => console.log('Error fetching bank info:', err));
    }
  }, [worker?._id]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    if (worker?._id) {
      try {
        const data = await getWorkerEarnings(worker._id);
        if (data?.walletBalance !== undefined && data.walletBalance > 0) setWalletBalance(data.walletBalance);
        setTransactions(data?.transactions || []);

        const bData = await getWorkerBankInfo(worker._id);
        if (bData && (bData.bankName || bData.accountNumber || bData.upiId)) {
          setBankInfo(bData);
        }
      } catch (err) {
        console.log('Error refreshing earnings:', err);
      }
    }
    setRefreshing(false);
  }, [refreshWorker, worker?._id]);

  // Real per-period breakdown — every card used to show the exact same
  // lifetime total regardless of its label. Group by each booking's real
  // completion date instead.
  const getCompletedDate = (b: typeof completedBookings[number]) =>
    new Date(b.completedAt || b.updatedAt || b.createdAt || Date.now());

  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  // Week starts Monday
  const todayIndexMon0 = (today.getDay() + 6) % 7;
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfToday.getDate() - todayIndexMon0);

  const todaysBookings = completedBookings.filter(b => getCompletedDate(b) >= startOfToday);
  const weekBookings = completedBookings.filter(b => getCompletedDate(b) >= startOfWeek);
  const monthBookings = completedBookings.filter(b => getCompletedDate(b) >= startOfMonth);

  const todaysEarnings = todaysBookings.reduce((sum, b) => sum + getNetWorkerPayout(b), 0);
  const weekEarnings = weekBookings.reduce((sum, b) => sum + getNetWorkerPayout(b), 0);
  const monthEarnings = monthBookings.reduce((sum, b) => sum + getNetWorkerPayout(b), 0);

  const earningsPeriod = [
    { label: "Today's Payout", val: `₹${todaysEarnings.toFixed(2)}`, jobs: `${todaysBookings.length} Jobs`, bg: COLORS.surface, border: COLORS.primary, accent: COLORS.primary },
    { label: "This Week", val: `₹${weekEarnings.toFixed(2)}`, jobs: `${weekBookings.length} Jobs`, bg: COLORS.surface, border: '#083281', accent: COLORS.primary },
    { label: "This Month", val: `₹${monthEarnings.toFixed(2)}`, jobs: `${monthBookings.length} Jobs`, bg: COLORS.surface, border: '#F59E0B', accent: COLORS.primary },
    { label: "Lifetime Earnings", val: `₹${totalEarnings.toFixed(2)}`, jobs: `${completedBookings.length} Jobs`, bg: COLORS.surface, border: COLORS.textMuted, accent: COLORS.primary },
  ];

  // Real Mon–Sun bar chart, browsable to previous weeks — instead of a
  // fixed mock shape with only "Thu" ever showing a (still hardcoded)
  // real value for whatever week happened to be current.
  const [weekOffset, setWeekOffset] = useState(0); // 0 = this week, -1 = last week, etc.
  const selectedWeekStart = new Date(startOfWeek);
  selectedWeekStart.setDate(startOfWeek.getDate() + weekOffset * 7);
  const selectedWeekEnd = new Date(selectedWeekStart);
  selectedWeekEnd.setDate(selectedWeekStart.getDate() + 6);

  const weekDayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weekDayTotals = weekDayLabels.map((label, idx) => {
    const dayStart = new Date(selectedWeekStart);
    dayStart.setDate(selectedWeekStart.getDate() + idx);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayStart.getDate() + 1);
    const amt = completedBookings
      .filter(b => { const d = getCompletedDate(b); return d >= dayStart && d < dayEnd; })
      .reduce((sum, b) => sum + getNetWorkerPayout(b), 0);
    return { day: label, date: dayStart.getDate(), amt, isToday: weekOffset === 0 && idx === todayIndexMon0 };
  });
  const maxDayTotal = Math.max(...weekDayTotals.map(d => d.amt), 1);
  const selectedWeekTotal = weekDayTotals.reduce((sum, d) => sum + d.amt, 0);
  const weeklyAvgPerDay = selectedWeekTotal / 7;
  const weekRangeLabel = `${selectedWeekStart.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} - ${selectedWeekEnd.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}`;

  // Job Performance Metrics used to show four entirely hardcoded rows
  // ("Rain Hour Incentives", a fixed "100%" acceptance rate) that don't
  // correspond to any tracked feature or data in this app — replaced with
  // what's honestly derivable from real booking data instead of inventing
  // numbers for features that don't exist.
  const totalDeductions = completedBookings.reduce((sum, b) => {
    const gross = Number(b.totalAmount ?? b.amount ?? b.subcategory?.price ?? 0);
    return sum + Math.max(0, gross - getNetWorkerPayout(b));
  }, 0);
  const avgJobValue = completedBookings.length > 0 ? totalEarnings / completedBookings.length : 0;

  const handleWithdraw = async () => {
    const amt = parseFloat(withdrawAmount) || 0;
    if (amt <= 0) {
      alert("Please enter a valid transfer amount.");
      return;
    }
    if (amt > walletBalance) {
      alert(`Insufficient available balance! Maximum withdrawable amount is ₹${walletBalance.toFixed(2)}.`);
      return;
    }
    if (payoutMethod === 'bank' && !bankInfo?.accountNumber) {
      alert("No Bank Account connected! Please tap 'Add Bank Account' to register your details.");
      onNavigateTo('BankInfo');
      return;
    }
    if (payoutMethod === 'upi' && !bankInfo?.upiId) {
      alert("No UPI ID registered! Please tap 'Add Bank Account' to set your UPI ID.");
      onNavigateTo('BankInfo');
      return;
    }

    const destination = payoutMethod === 'bank' 
      ? `${bankInfo?.bankName || 'Bank Account'} (***${(bankInfo?.accountNumber || '0000').slice(-4)})` 
      : `UPI ID (${bankInfo?.upiId})`;

    setIsWithdrawing(true);
    try {
      const res = await requestWorkerWithdrawal({
        workerId: String(worker?._id || 'w_test'),
        amount: amt,
        payoutMethod,
        destination
      });
      setIsWithdrawing(false);
      setWalletBalance(prev => Math.max(0, prev - amt));
      const utr = res.utr || `RZP${Date.now()}`;
      setTransactions(prev => [
        {
          id: utr,
          type: `Withdrawal via ${payoutMethod === 'bank' ? 'Bank IMPS' : 'Instant UPI'}`,
          amount: `-₹${amt.toFixed(2)}`,
          status: 'Paid via Razorpay X',
          date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          destination
        },
        ...prev
      ]);
      setWithdrawSuccess(true);
      setTimeout(() => setWithdrawSuccess(false), 4000);
    } catch (e: any) {
      setIsWithdrawing(false);
      alert(e?.response?.data?.message || 'Withdrawal request failed. Please try again.');
    }
  };

  const handleAddMoney = () => {
    const amt = parseFloat(addAmount) || 0;
    if (amt <= 0) {
      alert("Please enter a valid amount to add.");
      return;
    }

    setIsAddingMoney(true);
    setTimeout(() => {
      setIsAddingMoney(false);
      setWalletBalance(prev => prev + amt);
      const txnId = `RZP_RECHARGE_${Date.now()}`;
      setTransactions(prev => [
        {
          id: txnId,
          type: 'Wallet Recharge (Razorpay UPI)',
          amount: `+₹${amt.toFixed(2)}`,
          status: 'Completed (Credit)',
          date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          destination: 'Needs2U Wallet Balance'
        },
        ...prev
      ]);
      setAddMoneyModalVisible(false);
      alert(`₹${amt.toFixed(2)} added to your Needs2U Wallet successfully via Razorpay!`);
    }, 1200);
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
              <View key={idx} style={[styles.metricCard, { backgroundColor: p.bg, borderColor: p.border }]}>
                <View style={[styles.metricAccentBar, { backgroundColor: p.border }]} />
                <Text style={[styles.metricLabel, { color: p.accent }]}>{p.label}</Text>
                <Text style={[styles.metricVal, { color: p.accent }]}>{p.val}</Text>
                <View style={styles.metricJobPill}>
                  <Text style={[styles.metricJobs, { color: p.accent }]}>{p.jobs}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Bar Chart */}
          <Text style={styles.sectionTitle}>Weekly Earnings Analytics</Text>
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <View>
                <Text style={styles.chartSub}>Weekly Payouts Distribution</Text>
                <Text style={styles.chartHeaderDesc}>{weekRangeLabel}{weekOffset === 0 ? ' · This Week' : ''}</Text>
              </View>
              <View style={styles.chartTotalBadge}>
                <Text style={styles.chartHeaderTotal}>Avg. ₹{weeklyAvgPerDay.toFixed(0)} / Day</Text>
              </View>
            </View>

            {/* Week navigation — browse previous weeks' data */}
            <View style={styles.weekNavRow}>
              <TouchableOpacity style={styles.weekNavBtn} onPress={() => setWeekOffset(o => o - 1)} activeOpacity={0.7}>
                <ChevronLeftIcon color={COLORS.primary} size={14} />
                <Text style={styles.weekNavBtnText}>Previous Week</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.weekNavBtn}
                onPress={() => setWeekOffset(o => Math.min(0, o + 1))}
                disabled={weekOffset === 0}
                activeOpacity={0.7}
              >
                <Text style={[styles.weekNavBtnText, weekOffset === 0 && styles.weekNavBtnTextDisabled]}>Next Week</Text>
                <ChevronRightIcon color={weekOffset === 0 ? COLORS.textMuted : COLORS.primary} size={14} />
              </TouchableOpacity>
            </View>

            <View style={styles.barChartContainer}>
              {weekDayTotals.map((bar, idx) => (
                <View key={idx} style={styles.barCol}>
                  <Text style={[styles.barAmtText, bar.isToday && { color: COLORS.primary }]}>₹{bar.amt.toFixed(0)}</Text>
                  <View style={[
                    styles.barFill,
                    { height: Math.max(6, (bar.amt / maxDayTotal) * 100) },
                    bar.isToday ? styles.barFillActive : null
                  ]} />
                  <Text style={[styles.barLabel, bar.isToday && { color: COLORS.primary, fontWeight: '800' }]}>{bar.day}</Text>
                  <Text style={[styles.barDateText, bar.isToday && { color: COLORS.primary, fontWeight: '800' }]}>{bar.date}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Job analytics list */}
          <Text style={styles.sectionTitle}>Job Performance Metrics</Text>
          <View style={styles.analyticsCard}>
            {[
              {
                label: 'Platform Fees Deducted',
                val: `₹${totalDeductions.toFixed(2)}`,
                sub: 'GST + convenience + insurance, lifetime',
                valColor: COLORS.textPrimary
              },
              {
                label: 'Average Job Value',
                val: `₹${avgJobValue.toFixed(2)}`,
                sub: 'Net payout per completed job',
                valColor: COLORS.success
              },
              {
                label: 'Jobs Completed This Month',
                val: `${monthBookings.length}`,
                sub: 'Completed this calendar month',
                valColor: COLORS.textPrimary
              }
            ].map((item, idx) => (
              <View key={idx} style={[styles.analyticsRow, idx < 2 ? styles.analyticsDivider : null]}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={styles.analyticsLabelText}>{item.label}</Text>
                  <Text style={styles.analyticsSubText}>{item.sub}</Text>
                </View>
                <Text style={[styles.analyticsValText, { color: item.valColor }]}>{item.val}</Text>
              </View>
            ))}
          </View>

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
          {/* Bank Settlement Banner */}
          <View style={{ backgroundColor: '#EFF6FF', borderRadius: 14, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#BFDBFE' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <ShieldIcon color="#1D4ED8" size={18} />
              <Text style={{ color: '#1E40AF', fontWeight: '800', fontSize: 13, marginLeft: 6 }}>
                Bank Settlement Policy
              </Text>
            </View>
            <Text style={{ color: '#1E3A8A', fontSize: 11, lineHeight: 16, fontWeight: '500' }}>
              Completed job payouts are verified and automatically transferred directly to your registered bank account or UPI ID via Razorpay X.
            </Text>
          </View>

          {/* ── Balance Card ── */}
          <View style={styles.walletHeaderCard}>
            {/* Decorative background circles */}
            <View style={styles.walletDeco1} />
            <View style={styles.walletDeco2} />

            <View style={styles.walletLabelRow}>
              <View style={styles.walletLabelDot} />
              <Text style={styles.walletLabel}>AVAILABLE WALLET BALANCE</Text>
            </View>

            <Text style={styles.walletBalanceVal}>₹{walletBalance.toFixed(2)}</Text>
            <Text style={styles.walletBalanceSub}>Ready for instant bank transfer</Text>

            <View style={styles.walletDivider} />

            <View style={styles.walletGrid}>
              <View style={styles.walletGridItem}>
                <Text style={styles.walletGridLabel}>PENDING SETTLEMENTS</Text>
                <Text style={styles.walletGridVal}>₹{pendingSettlementAmount.toFixed(2)}</Text>
              </View>
              <View style={styles.walletGridSep} />
              <TouchableOpacity 
                style={[styles.walletGridItem, { alignItems: 'flex-end' }]}
                onPress={() => onNavigateTo('BankInfo')}
              >
                <Text style={styles.walletGridLabel}>CONNECTED BANK</Text>
                <Text style={styles.walletGridVal}>
                  {bankInfo?.bankName 
                    ? `${bankInfo.bankName} (***${(bankInfo.accountNumber || '0000').slice(-4)})` 
                    : bankInfo?.upiId 
                      ? `UPI: ${bankInfo.upiId}` 
                      : 'Add Bank Account ➔'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* ── Add Money Action Card ── */}
          <TouchableOpacity 
            style={{
              backgroundColor: '#083281',
              borderRadius: 16,
              padding: 16,
              marginVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              elevation: 3,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.15,
              shadowRadius: 6
            }}
            onPress={() => setAddMoneyModalVisible(true)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' }}>
                <Text style={{ fontSize: 20, color: '#fff' }}>💳</Text>
              </View>
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#ffffff' }}>Add Money to Wallet</Text>
                <Text style={{ fontSize: 11, color: '#93C5FD', marginTop: 2 }}>Recharge instantly via Razorpay UPI / GPay / Cards</Text>
              </View>
            </View>
            <View style={{ backgroundColor: '#ffffff', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#083281' }}>+ Add Funds</Text>
            </View>
          </TouchableOpacity>

          {/* ── Transfer Card ── */}
          <View style={styles.withdrawCard}>
            <View style={styles.withdrawHeadRow}>
              <View style={styles.withdrawIconBox}>
                <Text style={styles.withdrawIcon}>↗</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.withdrawHeading}>Transfer Settlement Payout</Text>
                <Text style={styles.withdrawSub}>Select payout destination and transfer funds via Razorpay X.</Text>
              </View>
            </View>

            {/* Payout Method Selection Chips */}
            <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginTop: 12, marginBottom: 6 }}>
              Select Payout Method
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <TouchableOpacity 
                style={{
                  flex: 1,
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: payoutMethod === 'bank' ? COLORS.primary : COLORS.border,
                  backgroundColor: payoutMethod === 'bank' ? COLORS.primaryLight : '#F8FAFC'
                }}
                onPress={() => setPayoutMethod('bank')}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: payoutMethod === 'bank' ? COLORS.primary : COLORS.textPrimary }}>
                  🏦 Bank Account
                </Text>
                <Text style={{ fontSize: 10, color: COLORS.textMuted, marginTop: 2 }} numberOfLines={1}>
                  {bankInfo?.bankName ? `${bankInfo.bankName} (***${(bankInfo.accountNumber || '0000').slice(-4)})` : 'Tap to Add Bank'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={{
                  flex: 1,
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: payoutMethod === 'upi' ? COLORS.primary : COLORS.border,
                  backgroundColor: payoutMethod === 'upi' ? COLORS.primaryLight : '#F8FAFC'
                }}
                onPress={() => setPayoutMethod('upi')}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: payoutMethod === 'upi' ? COLORS.primary : COLORS.textPrimary }}>
                  ⚡ Instant UPI
                </Text>
                <Text style={{ fontSize: 10, color: COLORS.textMuted, marginTop: 2 }} numberOfLines={1}>
                  {bankInfo?.upiId ? bankInfo.upiId : 'Tap to Add UPI'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.withdrawInputLabel}>Enter Transfer Amount</Text>
            <View style={styles.withdrawInputContainer}>
              <Text style={styles.currencySymbol}>₹</Text>
              <TextInput
                style={styles.withdrawInput}
                keyboardType="number-pad"
                value={withdrawAmount}
                onChangeText={setWithdrawAmount}
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            {/* Quick-fill chips */}
            <View style={styles.quickAmountRow}>
              {['100', '500', '1000'].map(amt => (
                <TouchableOpacity
                  key={amt}
                  style={[styles.quickChip, withdrawAmount === amt && styles.quickChipActive]}
                  onPress={() => setWithdrawAmount(amt)}
                >
                  <Text style={[styles.quickChipText, withdrawAmount === amt && styles.quickChipTextActive]}>₹{amt}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.quickChip, withdrawAmount === String(walletBalance) && styles.quickChipActive]}
                onPress={() => setWithdrawAmount(String(walletBalance.toFixed(2)))}
              >
                <Text style={[styles.quickChipText, withdrawAmount === String(walletBalance.toFixed(2)) && styles.quickChipTextActive]}>Max</Text>
              </TouchableOpacity>
            </View>

            {withdrawSuccess ? (
              <View style={styles.payoutSuccessBanner}>
                <CheckCircleIcon color={COLORS.success} size={20} />
                <View style={{ width: 8 }} />
                <Text style={styles.payoutSuccessText}>
                  Transfer Initiated! ₹{withdrawAmount} sent to {payoutMethod === 'bank' ? 'Bank Account' : 'UPI ID'} via Razorpay X.
                </Text>
              </View>
            ) : null}

            <Button
              title={isWithdrawing ? "Processing..." : `Transfer ₹${withdrawAmount || '0'} to ${payoutMethod === 'bank' ? 'Bank Account' : 'UPI'}`}
              onPress={handleWithdraw}
              variant="primary"
              size="lg"
              loading={isWithdrawing}
              style={{ width: '100%', marginTop: 16 }}
            />
          </View>

          {/* ── Completed Jobs stat ── */}
          <View style={styles.summaryBox}>
            <View>
              <Text style={styles.summaryBoxLabel}>Completed Jobs</Text>
              <Text style={styles.summaryBoxSub}>All time</Text>
            </View>
            <View style={styles.summaryBoxValContainer}>
              <Text style={styles.summaryBoxVal}>{completedBookings.length}</Text>
            </View>
          </View>

          {/* ── Safety card ── */}
          <View style={styles.walletSafetyCard}>
            <View style={styles.walletSafetyIconBox}>
              <ShieldIcon color={COLORS.primary} size={20} />
            </View>
            <View style={{ width: 12 }} />
            <Text style={styles.walletSafetyText}>
              Needs2U Partner Shield: 100% direct bank payout integration with bank authorization protocols.
            </Text>
          </View>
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
            {transactions.length > 0 ? (
              transactions.map((tx) => (
                <Card key={tx.id || Math.random().toString()} style={styles.txCard}>
                  <View style={styles.txHeader}>
                    <View style={{ flex: 1, marginRight: 12 }}>
                      <Text style={styles.txDesc}>{tx.type || tx.description || 'Transaction'}</Text>
                      <Text style={styles.txDate}>{tx.date}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[
                        styles.txAmount,
                        { color: String(tx.amount || '').startsWith('+') ? COLORS.success : COLORS.textPrimary }
                      ]}>
                        {tx.amount}
                      </Text>
                      <Badge 
                        label={tx.status} 
                        type={tx.status?.includes('Completed') || tx.status?.includes('Success') ? 'success' : 'warning'} 
                      />
                    </View>
                  </View>
                </Card>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateIcon}>📋</Text>
                <Text style={styles.emptyStateTitle}>No transactions yet</Text>
                <Text style={styles.emptyStateSub}>Your earnings and withdrawals will appear here.</Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}

      {/* ── Add Money Modal ── */}
      <Modal visible={addMoneyModalVisible} animationType="slide" transparent={true}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: COLORS.textPrimary }}>Add Money to Wallet</Text>
              <TouchableOpacity onPress={() => setAddMoneyModalVisible(false)} style={{ padding: 4 }}>
                <Text style={{ fontSize: 20, color: COLORS.textMuted, fontWeight: '800' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 8 }}>Enter Recharge Amount (₹)</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: COLORS.primary, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#F8FAFC' }}>
              <Text style={{ fontSize: 24, fontWeight: '800', color: COLORS.primary, marginRight: 8 }}>₹</Text>
              <TextInput
                style={{ flex: 1, fontSize: 24, fontWeight: '800', color: COLORS.textPrimary }}
                keyboardType="number-pad"
                value={addAmount}
                onChangeText={setAddAmount}
                placeholder="500"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginVertical: 16 }}>
              {['100', '500', '1000', '2000'].map(amt => (
                <TouchableOpacity
                  key={amt}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 20,
                    backgroundColor: addAmount === amt ? COLORS.primaryLight : '#F1F5F9',
                    borderWidth: 1.5,
                    borderColor: addAmount === amt ? COLORS.primary : COLORS.border,
                    alignItems: 'center'
                  }}
                  onPress={() => setAddAmount(amt)}
                >
                  <Text style={{ fontSize: 13, fontWeight: '800', color: addAmount === amt ? COLORS.primary : COLORS.textSecondary }}>₹{amt}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 16, textAlign: 'center' }}>
              Secured by Razorpay • Instant Wallet Credit
            </Text>

            <Button
              title={isAddingMoney ? "Opening Razorpay..." : `Pay ₹${addAmount || '0'} via Razorpay`}
              onPress={handleAddMoney}
              variant="primary"
              size="lg"
              loading={isAddingMoney}
              style={{ width: '100%' }}
            />
          </View>
        </View>
      </Modal>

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
    padding: 16,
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
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 20,
    marginBottom: 10,
    letterSpacing: 0.2,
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

  // ── Overview: Metric Cards ──
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  metricCard: {
    width: '48%',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 2,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  metricAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 4,
    bottom: 0,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 6,
  },
  metricVal: {
    fontSize: 22,
    fontWeight: '900',
    marginTop: 8,
    marginLeft: 6,
  },
  metricJobPill: {
    marginTop: 6,
    marginLeft: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  metricJobs: {
    fontSize: 10,
    fontWeight: '600',
  },

  // ── Chart ──
  chartCard: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 18,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  chartSub: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  chartHeaderDesc: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  chartTotalBadge: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chartHeaderTotal: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primary,
  },
  barChartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 140,
    paddingBottom: 8,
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
    width: 16,
    backgroundColor: COLORS.borderLight,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  barFillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primaryDark,
  },
  barLabel: {
    fontSize: 9,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 6,
  },
  barDateText: {
    fontSize: 8,
    color: COLORS.textMuted,
    fontWeight: '500',
    marginTop: 1,
  },
  weekNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  weekNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  weekNavBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  weekNavBtnTextDisabled: {
    color: COLORS.textMuted,
  },

  // ── Analytics List ──
  analyticsCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 18,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  analyticsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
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
  },

  // ── Wallet Balance Card ──
  walletHeaderCard: {
    backgroundColor: COLORS.secondary,
    borderRadius: 22,
    padding: 22,
    overflow: 'hidden',
    position: 'relative',
    elevation: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
  },
  walletDeco1: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(46, 99, 231, 0.12)',
    top: -50,
    right: -40,
  },
  walletDeco2: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(46, 99, 231, 0.08)',
    bottom: -20,
    left: 20,
  },
  walletLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  walletLabelDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.accent,
    marginRight: 7,
  },
  walletLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.55)',
    letterSpacing: 1.2,
  },
  walletBalanceVal: {
    fontSize: 40,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1,
    marginBottom: 4,
  },
  walletBalanceSub: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.45)',
    fontWeight: '500',
    marginBottom: 18,
  },
  walletDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginBottom: 16,
  },
  walletGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  walletGridItem: {
    flex: 1,
  },
  walletGridSep: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginHorizontal: 16,
  },
  walletGridLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.4)',
    letterSpacing: 0.8,
  },
  walletGridVal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 4,
  },

  // ── Transfer Card ──
  withdrawCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginTop: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
  },
  withdrawHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    gap: 12,
  },
  withdrawIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  withdrawIcon: {
    fontSize: 20,
    color: COLORS.primary,
    fontWeight: '900',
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
  },
  withdrawInputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 8,
    letterSpacing: 0.3,
  },
  withdrawInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F7FC',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  currencySymbol: {
    fontSize: 26,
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

  // Quick-fill chips
  quickAmountRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  quickChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F0F4FB',
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  quickChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  quickChipTextActive: {
    color: COLORS.primary,
  },

  payoutSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    padding: 12,
    borderRadius: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#6EE7B7',
  },
  payoutSuccessText: {
    color: '#065F46',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },

  // ── Completed Jobs stat ──
  summaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 18,
    padding: 18,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#B8CBE5',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  summaryBoxLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  summaryBoxSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  summaryBoxValContainer: {
    backgroundColor: COLORS.primary,
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryBoxVal: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
  },

  // ── Safety card ──
  walletSafetyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  walletSafetyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletSafetyText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
    flex: 1,
    lineHeight: 17,
  },

  // ── Transaction List ──
  txListContainer: {
    marginTop: 4,
  },
  txCard: {
    padding: 14,
    borderRadius: 16,
    marginBottom: 10,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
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

  // ── Empty State ──
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyStateIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  emptyStateSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});
