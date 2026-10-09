import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Modal,
  ActivityIndicator
} from 'react-native';
import { WebView } from 'react-native-webview';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { COLORS } from '../theme/colors';
import { Card, Button, Badge } from '../components/UI';
import { ShieldIcon, CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon } from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { getWorkerEarnings, getWorkerBankInfo, getNetWorkerPayout, requestWorkerWithdrawal, addWorkerWalletFunds, getRazorpayKeyId, BASE_URL } from '../lib/api';
import { useResponsive } from '../lib/useResponsive';
import { DeliveryPlans } from '../components/DeliveryPlans';

interface EarningsScreenProps {
  onNavigateTo: (screen: string) => void;
}

export const EarningsScreen: React.FC<EarningsScreenProps> = ({ onNavigateTo }) => {
  const { worker, bookings, refreshWorker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      bookings: state.bookings,
      refreshWorker: state.refreshWorker,
    }))
  );
  const { t } = useTranslation();
  const { isTablet, gridColumns } = useResponsive();
  const metricColumns = isTablet ? gridColumns : 2;
  const metricCardWidthPercent = 100 / metricColumns - 2;

  const completedBookings = bookings.filter(b => b.status === 'Completed');
  
  // Real Net Worker Earnings (Gross total minus GST and Platform fees)
  const totalEarnings = completedBookings.reduce((sum, b) => sum + getNetWorkerPayout(b), 0);

  // Earnings from jobs completed in the last 24 h, still inside the settlement window
  const now = Date.now();
  const holdWindowHours = 24;

  let pendingSettlementAmount = 0;

  completedBookings.forEach(b => {
    const completedTime = new Date(b.completedAt || b.updatedAt || b.createdAt || now).getTime();
    const ageHours = (now - completedTime) / (1000 * 60 * 60);
    if (ageHours < holdWindowHours) {
      pendingSettlementAmount += getNetWorkerPayout(b);
    }
  });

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
  // Real Razorpay checkout, opened once an amount is confirmed — same WebView
  // + hosted checkout.html pattern customerapp's RazorpayCheckoutScreen uses,
  // inlined here as a modal since this app navigates via plain screen-name
  // strings rather than a stack that can pass/return params easily.
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [checkoutRef, setCheckoutRef] = useState<string | null>(null);
  const [razorpayKeyId, setRazorpayKeyId] = useState<string | null>(null);
  
  // The real balance only comes from the server. Until it arrives this is
  // null and the card shows a loader: an estimate from completed jobs used to
  // be shown here first (and re-applied on every bookings refresh, even after
  // the real balance had loaded), so partners saw a wrong figure.
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [balanceLoadFailed, setBalanceLoadFailed] = useState(false);
  // The balance admin requires partners to keep in the wallet (0 = none).
  // The server refuses a withdrawal that would go below it; this is so the
  // screen can say so first.
  const [minWalletBalance, setMinWalletBalance] = useState(0);
  const withdrawableBalance = walletBalance === null ? null : Math.max(0, Math.round((walletBalance - minWalletBalance) * 100) / 100);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [bankInfo, setBankInfo] = useState<any>(null);

  React.useEffect(() => {
    if (worker?._id) {
      getWorkerEarnings(worker._id).then((data) => {
        if (data?.walletBalance !== undefined && data.walletBalance !== null) {
          setWalletBalance(Number(data.walletBalance) || 0);
          setBalanceLoadFailed(false);
        }
        setMinWalletBalance(Math.max(0, Number(data?.minWalletBalance) || 0));
        setTransactions(data?.transactions || []);
      }).catch(err => {
        console.log('Error fetching earnings:', err);
        setBalanceLoadFailed(true);
      });

      getWorkerBankInfo(worker._id).then((bData) => {
        if (bData && (bData.bankName || bData.accountNumber || bData.upiId)) {
          setBankInfo(bData);
        }
      }).catch(err => console.log('Error fetching bank info:', err));
    }
  }, [worker?._id]);

  const [refreshing, setRefreshing] = useState(false);
  // Reloads the delivery plans along with the rest of the screen.
  const [plansRefreshKey, setPlansRefreshKey] = useState(0);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setPlansRefreshKey((key) => key + 1);
    await refreshWorker();
    if (worker?._id) {
      try {
        const data = await getWorkerEarnings(worker._id);
        if (data?.walletBalance !== undefined && data.walletBalance !== null) {
          setWalletBalance(Number(data.walletBalance) || 0);
          setBalanceLoadFailed(false);
        }
        setMinWalletBalance(Math.max(0, Number(data?.minWalletBalance) || 0));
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
    { label: t('earnings_today'), val: `₹${todaysEarnings.toFixed(2)}`, jobs: `${todaysBookings.length} ${t('earnings_jobs_suffix')}`, bg: COLORS.surface, border: COLORS.primary, accent: COLORS.primary },
    { label: t('earnings_this_week'), val: `₹${weekEarnings.toFixed(2)}`, jobs: `${weekBookings.length} ${t('earnings_jobs_suffix')}`, bg: COLORS.surface, border: '#083281', accent: COLORS.primary },
    { label: t('earnings_this_month'), val: `₹${monthEarnings.toFixed(2)}`, jobs: `${monthBookings.length} ${t('earnings_jobs_suffix')}`, bg: COLORS.surface, border: '#F59E0B', accent: COLORS.primary },
    { label: t('earnings_lifetime'), val: `₹${totalEarnings.toFixed(2)}`, jobs: `${completedBookings.length} ${t('earnings_jobs_suffix')}`, bg: COLORS.surface, border: COLORS.textMuted, accent: COLORS.primary },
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
      alert(t('wallet_invalid_transfer_amount'));
      return;
    }
    if (walletBalance === null) {
      alert('Your wallet balance is still loading. Please try again in a moment.');
      return;
    }
    if (amt > walletBalance) {
      alert(`${t('wallet_insufficient_balance_prefix')}${walletBalance.toFixed(2)}.`);
      return;
    }
    if (minWalletBalance > 0 && amt > (withdrawableBalance ?? 0)) {
      alert(`A minimum balance of ₹${minWalletBalance.toFixed(2)} must stay in your wallet. You can withdraw up to ₹${(withdrawableBalance ?? 0).toFixed(2)}.`);
      return;
    }
    if (payoutMethod === 'bank' && !bankInfo?.accountNumber) {
      alert(t('wallet_no_bank_connected'));
      onNavigateTo('BankInfo');
      return;
    }
    if (payoutMethod === 'upi' && !bankInfo?.upiId) {
      alert(t('wallet_no_upi_registered'));
      onNavigateTo('BankInfo');
      return;
    }
    // The backend independently enforces this too (won't disburse to
    // unverified bank/UPI details) — checked here as well so the worker
    // gets a clear message instead of a round-trip error.
    if (bankInfo?.status && bankInfo.status !== 'Verified') {
      alert(
        bankInfo.status === 'Rejected'
          ? 'Your bank/UPI details were rejected by admin. Please update them before withdrawing.'
          : 'Your bank/UPI details are still pending admin verification. You can withdraw once they\'re approved.'
      );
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
      setWalletBalance(prev => Math.max(0, (prev ?? 0) - amt));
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
      alert(e?.response?.data?.message || t('wallet_withdrawal_failed'));
    }
  };

  // Opens a real Razorpay checkout for the confirmed amount and only credits
  // the wallet after that payment is verified server-side (backend's
  // /api/workers/:id/wallet/add-funds independently re-checks the payment
  // with Razorpay's own Orders API and validates the signature — it never
  // trusts anything this screen claims). Previously this was a setTimeout
  // that inflated the displayed balance with no payment ever collected.
  const handleAddMoney = async () => {
    const amt = parseFloat(addAmount) || 0;
    if (amt <= 0) {
      alert(t('wallet_invalid_add_amount'));
      return;
    }
    if (!worker?._id) {
      alert(t('dash_profile_not_loaded'));
      return;
    }

    setIsAddingMoney(true);
    try {
      if (!razorpayKeyId) {
        const keyId = await getRazorpayKeyId();
        if (!keyId) {
          setIsAddingMoney(false);
          alert('Payment is not configured. Please contact support.');
          return;
        }
        setRazorpayKeyId(keyId);
      }
      // Used as the Razorpay order receipt, which must be 40 characters or less
      setCheckoutRef(`wwallet_${String(worker._id).slice(0, 8)}_${Date.now()}`);
      setAddMoneyModalVisible(false);
      setCheckoutVisible(true);
    } finally {
      setIsAddingMoney(false);
    }
  };

  const handleCheckoutMessage = async (event: any) => {
    let data: any;
    try {
      data = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }

    if (data.event === 'payment.success') {
      setCheckoutVisible(false);
      if (!worker?._id) return;
      try {
        const result = await addWorkerWalletFunds(worker._id, {
          orderId: data.orderId,
          paymentId: data.paymentId,
          signature: data.signature,
        });
        if (result?.walletBalance !== undefined) setWalletBalance(result.walletBalance);
        if (result?.transaction) {
          setTransactions(prev => [
            {
              id: result.transaction.id,
              type: result.transaction.title || 'Wallet Recharge',
              amount: `+₹${Number(result.transaction.amount || 0).toFixed(2)}`,
              status: result.transaction.status || 'Completed',
              date: new Date(result.transaction.date || Date.now()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
            },
            ...prev
          ]);
        }
        const creditedAmount = Number(result?.transaction?.amount ?? parseFloat(addAmount) ?? 0);
        setAddAmount('500');
        alert(`${t('wallet_added_success_prefix')}${creditedAmount.toFixed(2)} ${t('wallet_added_success_suffix')}`);
      } catch (e: any) {
        alert(e?.response?.data?.message || 'Payment succeeded but we could not update your wallet. Please contact support with your payment ID.');
      }
    } else if (data.event === 'payment.failed') {
      setCheckoutVisible(false);
      alert(data.error || 'There was an issue processing your payment.');
    } else if (data.event === 'payment.cancelled') {
      setCheckoutVisible(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Tab Controller Headers */}
      <View style={styles.tabHeader}>
        {[
          { id: 'overview' as const, label: t('earnings_tab_summary') },
          { id: 'wallet' as const, label: t('earnings_tab_wallet') },
          { id: 'transactions' as const, label: t('earnings_tab_transactions') }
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
              <View key={idx} style={[styles.metricCard, { width: `${metricCardWidthPercent}%` }, { backgroundColor: p.bg, borderColor: p.border }]}>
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
          <Text style={styles.sectionTitle}>{t('earnings_weekly_analytics')}</Text>
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <View>
                <Text style={styles.chartSub}>{t('earnings_weekly_distribution')}</Text>
                <Text style={styles.chartHeaderDesc}>{weekRangeLabel}{weekOffset === 0 ? t('earnings_this_week_suffix') : ''}</Text>
              </View>
              <View style={styles.chartTotalBadge}>
                <Text style={styles.chartHeaderTotal}>{t('earnings_avg_prefix')} ₹{weeklyAvgPerDay.toFixed(2)} {t('earnings_per_day_suffix')}</Text>
              </View>
            </View>

            {/* Week navigation — browse previous weeks' data */}
            <View style={styles.weekNavRow}>
              <TouchableOpacity style={styles.weekNavBtn} onPress={() => setWeekOffset(o => o - 1)} activeOpacity={0.7}>
                <ChevronLeftIcon color={COLORS.primary} size={14} />
                <Text style={styles.weekNavBtnText}>{t('earnings_prev_week')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.weekNavBtn}
                onPress={() => setWeekOffset(o => Math.min(0, o + 1))}
                disabled={weekOffset === 0}
                activeOpacity={0.7}
              >
                <Text style={[styles.weekNavBtnText, weekOffset === 0 && styles.weekNavBtnTextDisabled]}>{t('earnings_next_week')}</Text>
                <ChevronRightIcon color={weekOffset === 0 ? COLORS.textMuted : COLORS.primary} size={14} />
              </TouchableOpacity>
            </View>

            <View style={styles.barChartContainer}>
              {weekDayTotals.map((bar, idx) => (
                <View key={idx} style={styles.barCol}>
                  <Text style={[styles.barAmtText, bar.isToday && { color: COLORS.primary }]}>₹{bar.amt.toFixed(2)}</Text>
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
          <Text style={styles.sectionTitle}>{t('earnings_job_performance')}</Text>
          <View style={styles.analyticsCard}>
            {[
              {
                label: t('earnings_platform_fees'),
                val: `₹${totalDeductions.toFixed(2)}`,
                sub: t('earnings_platform_fees_sub'),
                valColor: COLORS.textPrimary
              },
              {
                label: t('earnings_avg_job_value'),
                val: `₹${avgJobValue.toFixed(2)}`,
                sub: t('earnings_avg_job_value_sub'),
                valColor: COLORS.success
              },
              {
                label: t('earnings_jobs_completed_month'),
                val: `${monthBookings.length}`,
                sub: t('earnings_jobs_completed_month_sub'),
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
        <KeyboardAwareScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
          enableOnAndroid
          keyboardShouldPersistTaps="handled"
          extraScrollHeight={20}
        >
          {/* Bank Settlement Banner */}
          <View style={{ backgroundColor: '#EFF6FF', borderRadius: 14, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#BFDBFE' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <ShieldIcon color="#1D4ED8" size={18} />
              <Text style={{ color: '#1E40AF', fontWeight: '800', fontSize: 13, marginLeft: 6 }}>
                {t('wallet_bank_policy_title')}
              </Text>
            </View>
            <Text style={{ color: '#1E3A8A', fontSize: 11, lineHeight: 16, fontWeight: '500' }}>
              {t('wallet_bank_policy_desc')}
            </Text>
          </View>

          {/* ── Balance Card ── */}
          <View style={styles.walletHeaderCard}>
            {/* Decorative background circles */}
            <View style={styles.walletDeco1} />
            <View style={styles.walletDeco2} />

            <View style={styles.walletLabelRow}>
              <View style={styles.walletLabelDot} />
              <Text style={styles.walletLabel}>{t('wallet_available_balance')}</Text>
            </View>

            {walletBalance !== null ? (
              <>
                <Text style={styles.walletBalanceVal}>₹{walletBalance.toFixed(2)}</Text>
                <Text style={styles.walletBalanceSub}>{t('wallet_ready_transfer')}</Text>
                {minWalletBalance > 0 && (
                  <Text style={styles.walletBalanceSub}>
                    Minimum balance to keep: ₹{minWalletBalance.toFixed(2)} · You can withdraw: ₹{(withdrawableBalance ?? 0).toFixed(2)}
                  </Text>
                )}
              </>
            ) : balanceLoadFailed ? (
              <>
                <Text style={styles.walletBalanceVal}>₹--</Text>
                <Text style={styles.walletBalanceSub}>Couldn't load your balance. Pull down to refresh.</Text>
              </>
            ) : (
              <>
                <ActivityIndicator color="#FFFFFF" style={styles.walletBalanceLoader} />
                <Text style={styles.walletBalanceSub}>Loading your balance...</Text>
              </>
            )}

            <View style={styles.walletDivider} />

            <View style={styles.walletGrid}>
              <View style={styles.walletGridItem}>
                <Text style={styles.walletGridLabel}>{t('wallet_pending_settlements')}</Text>
                <Text style={styles.walletGridVal}>₹{pendingSettlementAmount.toFixed(2)}</Text>
              </View>
              <View style={styles.walletGridSep} />
              <TouchableOpacity
                style={[styles.walletGridItem, { alignItems: 'flex-end' }]}
                onPress={() => onNavigateTo('BankInfo')}
              >
                <Text style={styles.walletGridLabel}>{t('wallet_connected_bank')}</Text>
                <Text style={styles.walletGridVal}>
                  {bankInfo?.bankName
                    ? `${bankInfo.bankName} (***${(bankInfo.accountNumber || '0000').slice(-4)})`
                    : bankInfo?.upiId
                      ? `${t('wallet_upi_prefix')} ${bankInfo.upiId}`
                      : t('wallet_add_bank_cta')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Recharge plans for delivery partners: 0 commission while one runs. */}
          <View style={{ marginTop: 14 }}>
            <DeliveryPlans
              workerId={worker?._id}
              walletBalance={walletBalance}
              refreshKey={plansRefreshKey}
              onPurchased={(balance) => {
                setWalletBalance(balance);
                onRefresh();
              }}
              onAddMoney={() => setAddMoneyModalVisible(true)}
            />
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
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#ffffff' }}>{t('wallet_add_money')}</Text>
                <Text style={{ fontSize: 11, color: '#93C5FD', marginTop: 2 }}>{t('wallet_add_money_sub')}</Text>
              </View>
            </View>
            <View style={{ backgroundColor: '#ffffff', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#083281' }}>{t('wallet_add_funds_btn')}</Text>
            </View>
          </TouchableOpacity>

          {/* ── Transfer Card ── */}
          <View style={styles.withdrawCard}>
            <View style={styles.withdrawHeadRow}>
              <View style={styles.withdrawIconBox}>
                <Text style={styles.withdrawIcon}>↗</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.withdrawHeading}>{t('wallet_transfer_heading')}</Text>
                <Text style={styles.withdrawSub}>{t('wallet_transfer_sub')}</Text>
              </View>
            </View>

            {/* Payout Method Selection Chips */}
            <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginTop: 12, marginBottom: 6 }}>
              {t('wallet_select_payout_method')}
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
                  {t('wallet_bank_account_label')}
                </Text>
                <Text style={{ fontSize: 10, color: COLORS.textMuted, marginTop: 2 }} numberOfLines={1}>
                  {bankInfo?.bankName ? `${bankInfo.bankName} (***${(bankInfo.accountNumber || '0000').slice(-4)})` : t('wallet_tap_to_add_bank')}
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
                  {t('wallet_instant_upi_label')}
                </Text>
                <Text style={{ fontSize: 10, color: COLORS.textMuted, marginTop: 2 }} numberOfLines={1}>
                  {bankInfo?.upiId ? bankInfo.upiId : t('wallet_tap_to_add_upi')}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.withdrawInputLabel}>{t('wallet_enter_transfer_amount')}</Text>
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
                style={[styles.quickChip, withdrawableBalance !== null && withdrawAmount === withdrawableBalance.toFixed(2) && styles.quickChipActive]}
                onPress={() => { if (withdrawableBalance !== null) setWithdrawAmount(withdrawableBalance.toFixed(2)); }}
                disabled={withdrawableBalance === null}
              >
                <Text style={[styles.quickChipText, withdrawableBalance !== null && withdrawAmount === withdrawableBalance.toFixed(2) && styles.quickChipTextActive]}>{t('wallet_max_chip')}</Text>
              </TouchableOpacity>
            </View>

            {withdrawSuccess ? (
              <View style={styles.payoutSuccessBanner}>
                <CheckCircleIcon color={COLORS.success} size={20} />
                <View style={{ width: 8 }} />
                <Text style={styles.payoutSuccessText}>
                  {t('wallet_transfer_initiated_prefix')}{withdrawAmount} {t('wallet_sent_to')} {payoutMethod === 'bank' ? t('wallet_bank_account_word') : t('wallet_upi_id_word')} {t('wallet_via_razorpayx')}
                </Text>
              </View>
            ) : null}

            <Button
              title={isWithdrawing ? t('wallet_processing') : `${t('wallet_transfer_btn_prefix')}${withdrawAmount || '0'} ${t('wallet_to_word')} ${payoutMethod === 'bank' ? t('wallet_bank_account_word') : 'UPI'}`}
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
              <Text style={styles.summaryBoxLabel}>{t('wallet_completed_jobs')}</Text>
              <Text style={styles.summaryBoxSub}>{t('wallet_all_time')}</Text>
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
              {t('wallet_safety_text')}
            </Text>
          </View>
        </KeyboardAwareScrollView>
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
          <Text style={styles.screenHeading}>{t('tx_history_title')}</Text>
          <Text style={styles.screenSub}>{t('tx_history_sub')}</Text>

          <View style={styles.txListContainer}>
            {transactions.length > 0 ? (
              transactions.map((tx) => (
                <Card key={tx.id || Math.random().toString()} style={styles.txCard}>
                  <View style={styles.txHeader}>
                    <View style={{ flex: 1, marginRight: 12 }}>
                      <Text style={styles.txDesc}>{tx.type || tx.description || t('tx_fallback_type')}</Text>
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
                <Text style={styles.emptyStateTitle}>{t('tx_empty_title')}</Text>
                <Text style={styles.emptyStateSub}>{t('tx_empty_sub')}</Text>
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
              <Text style={{ fontSize: 18, fontWeight: '800', color: COLORS.textPrimary }}>{t('wallet_add_money')}</Text>
              <TouchableOpacity onPress={() => setAddMoneyModalVisible(false)} style={{ padding: 4 }}>
                <Text style={{ fontSize: 20, color: COLORS.textMuted, fontWeight: '800' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 8 }}>{t('addmoney_enter_amount')}</Text>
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
              {t('addmoney_secured_by')}
            </Text>

            <Button
              title={isAddingMoney ? t('addmoney_opening') : `${t('addmoney_pay_btn_prefix')}${addAmount || '0'} ${t('addmoney_via_razorpay_suffix')}`}
              onPress={handleAddMoney}
              variant="primary"
              size="lg"
              loading={isAddingMoney}
              style={{ width: '100%' }}
            />
          </View>
        </View>
      </Modal>

      {/* ── Real Razorpay Checkout Modal (Add Money) ── */}
      <Modal visible={checkoutVisible} animationType="slide" onRequestClose={() => setCheckoutVisible(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border }}>
            <TouchableOpacity onPress={() => setCheckoutVisible(false)} style={{ padding: 8, marginRight: 12 }}>
              <ChevronLeftIcon color={COLORS.textPrimary} size={22} />
            </TouchableOpacity>
            <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.textPrimary }}>Secure Checkout</Text>
          </View>
          {checkoutVisible && checkoutRef && razorpayKeyId ? (
            <WebView
              source={{ uri: `${BASE_URL}/public/checkout.html?amount=${Math.round((parseFloat(addAmount) || 0) * 100)}&bookingId=${checkoutRef}&key_id=${razorpayKeyId}` }}
              style={{ flex: 1 }}
              onMessage={handleCheckoutMessage}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              originWhitelist={['*']}
              startInLoadingState={true}
              renderLoading={() => <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />}
            />
          ) : (
            <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />
          )}
        </View>
      </Modal>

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
  walletBalanceLoader: {
    alignSelf: 'flex-start',
    marginVertical: 12,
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
