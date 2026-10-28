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
  ActivityIndicator,
  Linking
} from 'react-native';
import { WebView } from 'react-native-webview';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeftRight, ArrowUp, Calendar, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck,
  CircleMinus, Clock, CreditCard, Gift, Headphones, Info, Landmark, ListFilter, ShieldCheck, Star, Wallet, Zap,
} from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { Button } from '../components/UI';
import { CheckCircleIcon, ChevronLeftIcon } from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { getWorkerEarnings, getWorkerBankInfo, getNetWorkerPayout, requestWorkerWithdrawal, addWorkerWalletFunds, createWalletPayment, resolveImageUrl } from '../lib/api';
import { DeliveryPlans } from '../components/DeliveryPlans';

interface EarningsScreenProps {
  onNavigateTo: (screen: string) => void;
}

export const EarningsScreen: React.FC<EarningsScreenProps> = ({ onNavigateTo }) => {
  const { worker, bookings, refreshWorker, isOnline } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      isOnline: state.isOnline,
      bookings: state.bookings,
      refreshWorker: state.refreshWorker,
    }))
  );
  const { t } = useTranslation();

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

  const [activeTab, setActiveTab] = useState<'overview' | 'wallet' | 'transactions'>('wallet');
  // Earnings Summary: which period the Total Earnings card shows (0 today,
  // 1 this week, 2 this month, 3 lifetime).
  const [periodIndex, setPeriodIndex] = useState(2);
  // Transactions: the two filters, and whether the full list is shown.
  const [txRange, setTxRange] = useState<'all' | '7' | '30' | 'month'>('all');
  const [txType, setTxType] = useState<'all' | 'credit' | 'debit'>('all');
  const [openFilter, setOpenFilter] = useState<'range' | 'type' | null>(null);
  const [showAllTx, setShowAllTx] = useState(false);
  
  // Wallet Interaction State
  const [payoutMethod, setPayoutMethod] = useState<'bank' | 'upi'>('bank');
  const [withdrawAmount, setWithdrawAmount] = useState('500');
  const [withdrawSuccess, setWithdrawSuccess] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  // Add Money State
  const [addMoneyModalVisible, setAddMoneyModalVisible] = useState(false);
  const [addAmount, setAddAmount] = useState('500');
  const [isAddingMoney, setIsAddingMoney] = useState(false);
  // Real online checkout (HDFC SmartGateway), opened once an amount is
  // confirmed — the same WebView pattern customerapp's PaymentCheckoutScreen
  // uses, inlined here as a modal since this app navigates via plain
  // screen-name strings rather than a stack that can pass/return params
  // easily.
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  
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
          // Asked for; it is transferred to the bank by the team and then shows as Paid.
          status: 'Pending',
          date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          createdAt: new Date().toISOString(),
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

  // Opens a real online checkout for the confirmed amount and only credits
  // the wallet after that payment is verified server-side (backend's
  // /api/workers/:id/wallet/add-funds independently re-checks the payment
  // with the payment gateway — it never trusts anything this screen
  // claims). Previously this was a setTimeout that inflated the displayed
  // balance with no payment ever collected.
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
      const payment = await createWalletPayment(Math.round(amt * 100));
      if (!payment?.paymentUrl) {
        alert('Could not start the payment. Please try again.');
        return;
      }
      setCheckoutUrl(payment.paymentUrl);
      setAddMoneyModalVisible(false);
      setCheckoutVisible(true);
    } catch (e: any) {
      alert(e?.response?.data?.message || 'Could not start the payment. Please check your connection and try again.');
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

  // ── What the three tabs show ──
  const money = (value: number) => `₹${value.toFixed(2)}`;
  const bankLabel = bankInfo?.bankName
    ? `${bankInfo.bankName} (***${(bankInfo.accountNumber || '0000').slice(-4)})`
    : bankInfo?.upiId
      ? `${t('wallet_upi_prefix')} ${bankInfo.upiId}`
      : '';
  const hasAvatarImage = !!worker?.avatar && worker.avatar.length > 5;

  // The period shown on the Total Earnings card; tapping the pill moves on
  // to the next one.
  const selectedPeriod = [
    { label: t('earnings_today'), amount: todaysEarnings, jobs: todaysBookings.length },
    { label: t('earnings_this_week'), amount: weekEarnings, jobs: weekBookings.length },
    { label: t('earnings_this_month'), amount: monthEarnings, jobs: monthBookings.length },
    { label: t('earnings_lifetime'), amount: totalEarnings, jobs: completedBookings.length },
  ][periodIndex];

  // Transactions, narrowed by the two filters at the top of that tab.
  const txDate = (tx: any) => (tx.createdAt ? new Date(tx.createdAt) : new Date());
  const rangeStart = txRange === 'month'
    ? startOfMonth
    : txRange === 'all'
      ? null
      : new Date(startOfToday.getTime() - (Number(txRange) - 1) * 86400000);
  const shortDate = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const rangeLabel = rangeStart ? `${shortDate(rangeStart)} – ${shortDate(today)}` : 'All time';
  const isCredit = (tx: any) => String(tx.amount || '').startsWith('+');
  const filteredTransactions = transactions.filter((tx) => {
    if (rangeStart && txDate(tx) < rangeStart) return false;
    if (txType === 'credit') return isCredit(tx);
    if (txType === 'debit') return !isCredit(tx);
    return true;
  });
  const TX_PREVIEW = 6;
  const shownTransactions = showAllTx ? filteredTransactions : filteredTransactions.slice(0, TX_PREVIEW);

  // The round icon beside a transaction, picked from what it says it is.
  const txLook = (tx: any) => {
    const text = `${tx.type || ''} ${tx.status || ''}`.toLowerCase();
    if (/pending|processing/.test(String(tx.status || '').toLowerCase())) return { Icon: Clock, color: '#F59E0B', bg: '#FEF3C7' };
    if (/withdraw|bank|payout|transfer/.test(text)) return { Icon: Landmark, color: '#2563EB', bg: '#DBEAFE' };
    if (/bonus|reward|incentive|referral/.test(text)) return { Icon: Gift, color: '#7C3AED', bg: '#EDE9FE' };
    if (/fee|commission|deduct|plan|penalty/.test(text)) return { Icon: CircleMinus, color: '#EF4444', bg: '#FEE2E2' };
    if (/recharge|added|add money|add funds|top/.test(text)) return { Icon: ArrowUp, color: '#16A34A', bg: '#DCFCE7' };
    return isCredit(tx) ? { Icon: Landmark, color: '#7C3AED', bg: '#EDE9FE' } : { Icon: ArrowLeftRight, color: '#2563EB', bg: '#DBEAFE' };
  };
  const txStatusLook = (status: string) => {
    const s = String(status || '').toLowerCase();
    if (/pending|processing/.test(s)) return { label: 'Pending', color: '#D97706', bg: '#FEF3C7' };
    if (/fail|reject|cancel/.test(s)) return { label: 'Failed', color: '#DC2626', bg: '#FEE2E2' };
    return { label: 'Success', color: '#16A34A', bg: '#DCFCE7' };
  };

  const quickActions = [
    { key: 'bank', title: 'Bank Account', sub: bankInfo?.accountNumber ? `${bankInfo.bankName || 'Bank'} (***${String(bankInfo.accountNumber).slice(-4)})` : t('wallet_tap_to_add_bank'), Icon: Landmark, color: '#2563EB', bg: '#DBEAFE', go: 'BankInfo' },
    { key: 'upi', title: 'Instant UPI', sub: bankInfo?.upiId || t('wallet_tap_to_add_upi'), Icon: Zap, color: '#F59E0B', bg: '#FEF3C7', go: 'BankInfo' },
    { key: 'security', title: 'Security', sub: 'Account & safety settings', Icon: ShieldCheck, color: '#2563EB', bg: '#DBEAFE', go: 'Settings' },
    { key: 'help', title: 'Help & Support', sub: 'Get help anytime', Icon: Headphones, color: '#2563EB', bg: '#DBEAFE', go: 'Support' },
  ];

  const earningRows = [
    { key: 'done', title: 'Completed Jobs', sub: 'Payment received for completed jobs', value: money(totalEarnings), Icon: CircleCheck, color: '#16A34A', bg: '#DCFCE7', go: 'JobHistory' as string | null },
    { key: 'pending', title: 'Pending Settlements', sub: 'Amount in process', value: money(pendingSettlementAmount), Icon: Clock, color: '#F59E0B', bg: '#FEF3C7', go: null },
    { key: 'avg', title: t('earnings_avg_job_value'), sub: t('earnings_avg_job_value_sub'), value: money(avgJobValue), Icon: Gift, color: '#7C3AED', bg: '#EDE9FE', go: null },
    { key: 'fees', title: 'Adjustments', sub: t('earnings_platform_fees'), value: money(totalDeductions), Icon: CircleMinus, color: '#EF4444', bg: '#FEE2E2', go: null },
  ];

  return (
    <View style={ui.screen}>
      <View style={ui.sheet}>
        {/* Wallet Hub / Earnings Summary / Transactions */}
        <View style={ui.tabs}>
          {[
            { id: 'wallet' as const, label: t('earnings_tab_wallet') },
            { id: 'overview' as const, label: t('earnings_tab_summary') },
            { id: 'transactions' as const, label: t('earnings_tab_transactions') },
          ].map((tab) => (
            <TouchableOpacity
              key={tab.id}
              style={[ui.tab, activeTab === tab.id && ui.tabActive]}
              activeOpacity={0.85}
              onPress={() => {
                setActiveTab(tab.id);
                setWithdrawSuccess(false);
              }}
            >
              <Text style={[ui.tabText, activeTab === tab.id && ui.tabTextActive]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{tab.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ==========================================
            TAB 1: WALLET HUB
            ========================================== */}
        {activeTab === 'wallet' && (
          <KeyboardAwareScrollView
            style={ui.scroll}
            contentContainerStyle={ui.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
            }
            enableOnAndroid
            keyboardShouldPersistTaps="handled"
            extraScrollHeight={20}
          >
            {/* Hello card */}
            <View style={ui.helloCard}>
              <View style={ui.avatarWrap}>
                {hasAvatarImage ? (
                  <Image source={{ uri: resolveImageUrl(worker!.avatar) }} style={ui.avatar} contentFit="cover" />
                ) : (
                  <View style={[ui.avatar, ui.avatarBlank]}>
                    <Text style={ui.avatarLetter}>{worker?.avatar || (worker?.name || 'P').charAt(0).toUpperCase()}</Text>
                  </View>
                )}
                <View style={[ui.avatarDot, { backgroundColor: isOnline ? '#22C55E' : '#94A3B8' }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={ui.helloText}>Hello! 👋</Text>
                <Text style={ui.helloName} numberOfLines={1}>{worker?.name || 'Partner'}</Text>
                <View style={ui.ratingRow}>
                  <Star size={13} color="#F59E0B" fill="#F59E0B" />
                  <Text style={ui.ratingText}>
                    {Number(worker?.rating || 0).toFixed(1)} <Text style={ui.ratingCount}>({worker?.reviews || 0} reviews)</Text>
                  </Text>
                </View>
              </View>
            </View>

            {/* Balance card */}
            <LinearGradient colors={['#0B2A6F', '#0A2157']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={ui.balanceCard}>
              <View style={ui.balanceGlow} />
              <View style={ui.balanceTop}>
                <View style={ui.balanceIcon}>
                  <Wallet size={20} color="#FFFFFF" />
                </View>
                <Text style={ui.balanceLabel}>Available Wallet Balance</Text>
                {walletBalance !== null && (
                  <View style={ui.activePill}>
                    <View style={ui.activeDot} />
                    <Text style={ui.activeText}>Active</Text>
                  </View>
                )}
              </View>

              {walletBalance !== null ? (
                <>
                  <Text style={ui.balanceValue}>{money(walletBalance)}</Text>
                  <Text style={ui.balanceSub}>{t('wallet_ready_transfer')}</Text>
                  {minWalletBalance > 0 && (
                    <Text style={ui.balanceSub}>
                      Minimum balance to keep: {money(minWalletBalance)} · You can withdraw: {money(withdrawableBalance ?? 0)}
                    </Text>
                  )}
                </>
              ) : balanceLoadFailed ? (
                <>
                  <Text style={ui.balanceValue}>₹--</Text>
                  <Text style={ui.balanceSub}>Couldn't load your balance. Pull down to refresh.</Text>
                </>
              ) : (
                <>
                  <ActivityIndicator color="#FFFFFF" style={ui.balanceLoader} />
                  <Text style={ui.balanceSub}>Loading your balance...</Text>
                </>
              )}

              <View style={ui.balanceFoot}>
                <View style={{ flex: 1 }}>
                  <Text style={ui.footLabel}>Pending Settlements</Text>
                  <Text style={ui.footValue}>{money(pendingSettlementAmount)}</Text>
                </View>
                <View style={ui.footSep} />
                <TouchableOpacity style={ui.footBank} activeOpacity={0.8} onPress={() => onNavigateTo('BankInfo')}>
                  <View style={{ flex: 1 }}>
                    <Text style={ui.footLabel}>Connected Bank</Text>
                    <Text style={ui.footValue} numberOfLines={1}>{bankLabel || 'Add bank account'}</Text>
                  </View>
                  <View style={ui.footBankIcon}>
                    <Landmark size={15} color="#FFFFFF" />
                  </View>
                  <ChevronRight size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </LinearGradient>

            {/* Add money */}
            <TouchableOpacity style={ui.addCard} activeOpacity={0.9} onPress={() => setAddMoneyModalVisible(true)}>
              <View style={ui.addIcon}>
                <CreditCard size={22} color="#0B3A8F" />
              </View>
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={ui.addTitle}>{t('wallet_add_money')}</Text>
                <Text style={ui.addSub}>{t('wallet_add_money_sub')}</Text>
              </View>
              <View style={ui.addBtn}>
                <Text style={ui.addBtnText}>{t('wallet_add_funds_btn')}</Text>
                <ChevronRight size={14} color="#0B3A8F" />
              </View>
            </TouchableOpacity>

            {/* Recharge plans for delivery partners: 0 commission while one runs. */}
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

            {/* Quick actions */}
            <Text style={ui.sectionTitle}>Quick Actions</Text>
            <View style={ui.actionGrid}>
              {quickActions.map((action) => (
                <TouchableOpacity key={action.key} style={ui.actionCard} activeOpacity={0.85} onPress={() => onNavigateTo(action.go)}>
                  <View style={ui.actionTop}>
                    <View style={[ui.roundIcon, { backgroundColor: action.bg }]}>
                      <action.Icon size={20} color={action.color} />
                    </View>
                    <ChevronRight size={16} color="#64748B" />
                  </View>
                  <Text style={ui.actionTitle} numberOfLines={1}>{action.title}</Text>
                  <Text style={ui.actionSub} numberOfLines={1}>{action.sub}</Text>
                </TouchableOpacity>
              ))}
            </View>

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
                    {t('wallet_transfer_initiated_prefix')}{withdrawAmount} {t('wallet_sent_to')} {payoutMethod === 'bank' ? t('wallet_bank_account_word') : t('wallet_upi_id_word')}{t('wallet_via_razorpayx')}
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

            {/* Keep your earnings safe */}
            <View style={ui.safeCard}>
              <View style={ui.safeIcon}>
                <ShieldCheck size={24} color="#2563EB" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={ui.safeTitle}>Keep your earnings safe</Text>
                <Text style={ui.safeSub}>Fast • Secure • Hassle Free</Text>
                <Text style={ui.safeNote}>{t('wallet_safety_text')}</Text>
              </View>
            </View>
          </KeyboardAwareScrollView>
        )}

        {/* ==========================================
            TAB 2: EARNINGS SUMMARY
            ========================================== */}
        {activeTab === 'overview' && (
          <ScrollView
            style={ui.scroll}
            contentContainerStyle={ui.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
            }
          >
            {/* Total earnings */}
            <View style={ui.totalCard}>
              <LinearGradient colors={['#0E9F6E', '#34D399']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={ui.totalTop}>
                <View style={ui.totalHead}>
                  <View style={ui.totalIcon}>
                    <Wallet size={20} color="#FFFFFF" />
                  </View>
                  <Text style={ui.totalLabel}>Total Earnings</Text>
                  <TouchableOpacity style={ui.periodPill} activeOpacity={0.85} onPress={() => setPeriodIndex((i) => (i + 1) % 4)}>
                    <Calendar size={12} color="#047857" />
                    <Text style={ui.periodText} numberOfLines={1}>{selectedPeriod.label}</Text>
                  </TouchableOpacity>
                </View>
                <Text style={ui.totalValue}>{money(selectedPeriod.amount)}</Text>
              </LinearGradient>
              <View style={ui.totalStats}>
                <View style={ui.totalStat}>
                  <Text style={ui.totalStatValue}>{selectedPeriod.jobs}</Text>
                  <Text style={ui.totalStatLabel}>Completed Jobs</Text>
                </View>
                <View style={ui.totalStatSep} />
                <View style={ui.totalStat}>
                  <Text style={ui.totalStatValue}>{money(pendingSettlementAmount)}</Text>
                  <Text style={ui.totalStatLabel}>Pending</Text>
                </View>
                <View style={ui.totalStatSep} />
                <View style={ui.totalStat}>
                  <Text style={ui.totalStatValue}>{money(selectedPeriod.jobs > 0 ? selectedPeriod.amount / selectedPeriod.jobs : 0)}</Text>
                  <Text style={ui.totalStatLabel}>Avg per Job</Text>
                </View>
              </View>
            </View>

            {/* Earnings trend: the week's real day-by-day totals */}
            <View style={ui.trendCard}>
              <View style={ui.trendHead}>
                <View style={[ui.roundIcon, { backgroundColor: '#CCFBF1' }]}>
                  <ChartColumn size={20} color="#0D9488" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={ui.cardTitle}>Earnings Trend</Text>
                  <Text style={ui.cardSub}>{weekRangeLabel}{weekOffset === 0 ? t('earnings_this_week_suffix') : ''} · {t('earnings_avg_prefix')} {money(weeklyAvgPerDay)} {t('earnings_per_day_suffix')}</Text>
                </View>
              </View>

              {completedBookings.length === 0 && (
                <Text style={ui.trendEmpty}>Your earnings will appear here once you complete jobs.</Text>
              )}

              <View style={ui.bars}>
                {weekDayTotals.map((bar, idx) => (
                  <View key={idx} style={ui.barCol}>
                    <Text style={[ui.barAmount, bar.isToday && ui.barTodayText]} numberOfLines={1}>{bar.amt > 0 ? `₹${Math.round(bar.amt)}` : ''}</Text>
                    <View style={[ui.bar, { height: Math.max(6, (bar.amt / maxDayTotal) * 84) }, bar.isToday && ui.barToday]} />
                    <Text style={[ui.barDay, bar.isToday && ui.barTodayText]}>{bar.day}</Text>
                    <Text style={[ui.barDate, bar.isToday && ui.barTodayText]}>{bar.date}</Text>
                  </View>
                ))}
              </View>

              <View style={ui.weekNav}>
                <TouchableOpacity style={ui.weekBtn} onPress={() => setWeekOffset((o) => o - 1)} activeOpacity={0.7}>
                  <ChevronLeft size={14} color="#2563EB" />
                  <Text style={ui.weekBtnText}>{t('earnings_prev_week')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={ui.weekBtn} onPress={() => setWeekOffset((o) => Math.min(0, o + 1))} disabled={weekOffset === 0} activeOpacity={0.7}>
                  <Text style={[ui.weekBtnText, weekOffset === 0 && ui.weekBtnTextOff]}>{t('earnings_next_week')}</Text>
                  <ChevronRight size={14} color={weekOffset === 0 ? '#94A3B8' : '#2563EB'} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Earnings details */}
            <Text style={ui.sectionTitle}>Earnings Details</Text>
            {earningRows.map((row) => (
              <TouchableOpacity
                key={row.key}
                style={ui.detailRow}
                activeOpacity={row.go ? 0.85 : 1}
                disabled={!row.go}
                onPress={() => row.go && onNavigateTo(row.go)}
              >
                <View style={[ui.roundIcon, { backgroundColor: row.bg }]}>
                  <row.Icon size={20} color={row.color} />
                </View>
                <View style={{ flex: 1, marginHorizontal: 12 }}>
                  <Text style={ui.cardTitle} numberOfLines={1}>{row.title}</Text>
                  <Text style={ui.cardSub} numberOfLines={2}>{row.sub}</Text>
                </View>
                <Text style={ui.detailValue}>{row.value}</Text>
                {row.go ? <ChevronRight size={16} color="#64748B" style={{ marginLeft: 4 }} /> : null}
              </TouchableOpacity>
            ))}

            <View style={ui.infoBanner}>
              <View style={ui.infoIcon}>
                <Info size={15} color="#FFFFFF" />
              </View>
              <Text style={ui.infoText}>Earnings are updated regularly and may take some time to reflect in your wallet.</Text>
            </View>
          </ScrollView>
        )}

        {/* ==========================================
            TAB 3: TRANSACTIONS
            ========================================== */}
        {activeTab === 'transactions' && (
          <ScrollView
            style={ui.scroll}
            contentContainerStyle={ui.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
            }
          >
            {/* Date range */}
            <TouchableOpacity style={ui.filter} activeOpacity={0.85} onPress={() => setOpenFilter(openFilter === 'range' ? null : 'range')}>
              <Calendar size={18} color="#0B2A6F" />
              <Text style={ui.filterText} numberOfLines={1}>{rangeLabel}</Text>
              <ChevronDown size={18} color="#0F172A" />
            </TouchableOpacity>
            {openFilter === 'range' && (
              <View style={ui.filterMenu}>
                {([
                  { id: 'all', label: 'All time' },
                  { id: '7', label: 'Last 7 days' },
                  { id: '30', label: 'Last 30 days' },
                  { id: 'month', label: 'This month' },
                ] as const).map((option) => (
                  <TouchableOpacity key={option.id} style={ui.filterOption} onPress={() => { setTxRange(option.id); setOpenFilter(null); }}>
                    <Text style={[ui.filterOptionText, txRange === option.id && ui.filterOptionOn]}>{option.label}</Text>
                    {txRange === option.id ? <Check size={16} color="#2563EB" /> : null}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Type */}
            <TouchableOpacity style={ui.filter} activeOpacity={0.85} onPress={() => setOpenFilter(openFilter === 'type' ? null : 'type')}>
              <ListFilter size={18} color="#0B2A6F" />
              <Text style={ui.filterText} numberOfLines={1}>{txType === 'all' ? 'All Types' : txType === 'credit' ? 'Money In' : 'Money Out'}</Text>
              <ChevronDown size={18} color="#0F172A" />
            </TouchableOpacity>
            {openFilter === 'type' && (
              <View style={ui.filterMenu}>
                {([
                  { id: 'all', label: 'All Types' },
                  { id: 'credit', label: 'Money In' },
                  { id: 'debit', label: 'Money Out' },
                ] as const).map((option) => (
                  <TouchableOpacity key={option.id} style={ui.filterOption} onPress={() => { setTxType(option.id); setOpenFilter(null); }}>
                    <Text style={[ui.filterOptionText, txType === option.id && ui.filterOptionOn]}>{option.label}</Text>
                    {txType === option.id ? <Check size={16} color="#2563EB" /> : null}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={ui.historyHead}>
              <Text style={[ui.sectionTitle, { marginTop: 0, marginBottom: 0 }]}>{t('tx_history_title')}</Text>
              {filteredTransactions.length > TX_PREVIEW ? (
                <TouchableOpacity onPress={() => setShowAllTx((v) => !v)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={ui.viewAll}>{showAllTx ? 'Show Less' : 'View All'}</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {shownTransactions.length > 0 ? (
              shownTransactions.map((tx, index) => {
                const look = txLook(tx);
                const status = txStatusLook(tx.status);
                const credit = isCredit(tx);
                return (
                  <View key={tx.id || `tx-${index}`} style={ui.txRow}>
                    <View style={[ui.roundIcon, { backgroundColor: look.bg }]}>
                      <look.Icon size={20} color={look.color} />
                    </View>
                    <View style={{ flex: 1, marginHorizontal: 12 }}>
                      <Text style={ui.cardTitle} numberOfLines={1}>{tx.type || tx.description || t('tx_fallback_type')}</Text>
                      {tx.destination ? <Text style={ui.cardSub} numberOfLines={1}>{tx.destination}</Text> : null}
                      <Text style={ui.txDate}>{tx.date}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={ui.txAmount}>{String(tx.amount || '').replace(/^([+-])/, '$1 ')}</Text>
                      <View style={[ui.txStatus, { backgroundColor: status.bg }]}>
                        <Text style={[ui.txStatusText, { color: status.color }]}>{status.label}</Text>
                      </View>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={ui.empty}>
                <View style={[ui.roundIcon, { backgroundColor: '#DBEAFE', width: 56, height: 56, borderRadius: 28 }]}>
                  <ArrowLeftRight size={24} color="#2563EB" />
                </View>
                <Text style={ui.emptyTitle}>{transactions.length > 0 ? 'No transactions match these filters' : t('tx_empty_title')}</Text>
                <Text style={ui.emptySub}>{transactions.length > 0 ? 'Try a different date range or type.' : t('tx_empty_sub')}</Text>
              </View>
            )}
          </ScrollView>
        )}
      </View>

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
              title={isAddingMoney ? t('addmoney_opening') : `${t('addmoney_pay_btn_prefix')}${addAmount || '0'} ${t('addmoney_via_razorpay_suffix')}`.trim()}
              onPress={handleAddMoney}
              variant="primary"
              size="lg"
              loading={isAddingMoney}
              style={{ width: '100%' }}
            />
          </View>
        </View>
      </Modal>

      {/* ── Online Checkout Modal (Add Money) ── */}
      <Modal visible={checkoutVisible} animationType="slide" onRequestClose={() => setCheckoutVisible(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border }}>
            <TouchableOpacity onPress={() => setCheckoutVisible(false)} style={{ padding: 8, marginRight: 12 }}>
              <ChevronLeftIcon color={COLORS.textPrimary} size={22} />
            </TouchableOpacity>
            <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.textPrimary }}>Secure Checkout</Text>
          </View>
          {checkoutVisible && checkoutUrl ? (
            <WebView
              source={{ uri: checkoutUrl }}
              style={{ flex: 1 }}
              onMessage={handleCheckoutMessage}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              originWhitelist={['*']}
              onShouldStartLoadWithRequest={(request) => {
                // UPI apps (GPay, PhonePe, Paytm, BHIM…) are opened outside
                // the WebView; the payment page waits for them and goes on.
                if (/^(upi|intent|tez|gpay|phonepe|paytmmp|bhim|credpay):/i.test(request.url)) {
                  Linking.openURL(request.url).catch(() => alert('Could not open the payment app. Please make sure it is installed.'));
                  return false;
                }
                return true;
              }}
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

// The look of the three tabs.
const NAVY = '#0B2A6F';
const BLUE = '#1D4ED8';
const INK = '#0F172A';
const cardShadow = {
  shadowColor: '#0B2A6F',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
};

const ui = StyleSheet.create({
  // The blue behind the header carries on behind the sheet's rounded top.
  screen: { flex: 1, backgroundColor: NAVY },
  sheet: { flex: 1, backgroundColor: '#F6F9FE', borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 28 },

  tabs: { flexDirection: 'row', backgroundColor: '#EEF3FB', borderRadius: 24, padding: 4, marginHorizontal: 16, marginTop: 16, marginBottom: 12 },
  tab: { flex: 1, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  tabActive: { backgroundColor: BLUE, ...cardShadow },
  tabText: { fontSize: 12, fontWeight: '500', color: '#64748B' },
  tabTextActive: { color: '#FFFFFF', fontWeight: '700' },

  sectionTitle: { fontSize: 18, fontWeight: '700', color: INK, marginTop: 22, marginBottom: 12 },
  roundIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 14, fontWeight: '500', color: INK },
  cardSub: { fontSize: 11.5, color: '#64748B', marginTop: 3 },

  // Hello card
  helloCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#EEF2F8', ...cardShadow },
  avatarWrap: { marginRight: 14 },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarBlank: { backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { fontSize: 26, color: NAVY, fontWeight: '500' },
  avatarDot: { position: 'absolute', right: 1, bottom: 1, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#FFFFFF' },
  helloText: { fontSize: 14, color: INK, fontWeight: '500' },
  helloName: { fontSize: 19, color: INK, fontWeight: '700', marginTop: 1 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  ratingText: { fontSize: 13, color: INK, marginLeft: 5, fontWeight: '500' },
  ratingCount: { color: '#64748B', fontWeight: '400' },

  // Balance card
  balanceCard: { borderRadius: 20, padding: 16, marginTop: 14, overflow: 'hidden' },
  balanceGlow: { position: 'absolute', right: -60, top: 30, width: 240, height: 240, borderRadius: 120, backgroundColor: 'rgba(59,130,246,0.22)' },
  balanceTop: { flexDirection: 'row', alignItems: 'center' },
  balanceIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  balanceLabel: { flex: 1, fontSize: 13.5, color: '#FFFFFF', fontWeight: '500', marginLeft: 12 },
  activePill: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(22,163,74,0.9)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(134,239,172,0.7)' },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#BBF7D0', marginRight: 5 },
  activeText: { fontSize: 11, color: '#FFFFFF', fontWeight: '500' },
  balanceValue: { fontSize: 36, color: '#FFFFFF', fontWeight: '700', marginTop: 16 },
  balanceLoader: { alignSelf: 'flex-start', marginTop: 22, marginBottom: 8 },
  balanceSub: { fontSize: 12.5, color: '#DBEAFE', marginTop: 6, fontWeight: '500' },
  balanceFoot: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(3,18,58,0.45)', borderRadius: 14, padding: 14, marginTop: 18 },
  footLabel: { fontSize: 12, color: '#BFDBFE' },
  footValue: { fontSize: 15, color: '#FFFFFF', fontWeight: '700', marginTop: 6 },
  footSep: { width: 1, alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.2)', marginHorizontal: 12 },
  footBank: { flex: 1.25, flexDirection: 'row', alignItems: 'center' },
  footBankIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(59,130,246,0.55)', alignItems: 'center', justifyContent: 'center', marginHorizontal: 6 },

  // Add money
  addCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0B3A8F', borderRadius: 18, padding: 14, marginTop: 14, marginBottom: 14, ...cardShadow },
  addIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FDE68A', alignItems: 'center', justifyContent: 'center' },
  addTitle: { fontSize: 15, color: '#FFFFFF', fontWeight: '700' },
  addSub: { fontSize: 11.5, color: '#DBEAFE', marginTop: 3, lineHeight: 16 },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, paddingLeft: 12, paddingRight: 8, paddingVertical: 8 },
  addBtnText: { fontSize: 12, color: '#0B3A8F', fontWeight: '700', marginRight: 2 },

  // Quick actions
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  actionCard: { width: '48.4%', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#EEF2F8', ...cardShadow },
  actionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actionTitle: { fontSize: 14, color: INK, fontWeight: '500', marginTop: 12 },
  actionSub: { fontSize: 11.5, color: '#64748B', marginTop: 4 },

  safeCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EEF4FD', borderRadius: 18, padding: 16, marginTop: 14, borderWidth: 1, borderColor: '#DCE7F7' },
  safeIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center' },
  safeTitle: { fontSize: 14.5, color: INK, fontWeight: '500' },
  safeSub: { fontSize: 12, color: '#64748B', marginTop: 3 },
  safeNote: { fontSize: 11, color: '#64748B', marginTop: 6, lineHeight: 15 },

  // Earnings summary
  totalCard: { borderRadius: 20, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#D1FAE5', overflow: 'hidden', ...cardShadow },
  totalTop: { padding: 16, borderRadius: 20 },
  totalHead: { flexDirection: 'row', alignItems: 'center' },
  totalIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  totalLabel: { flex: 1, fontSize: 16, color: '#FFFFFF', fontWeight: '500', marginLeft: 12 },
  periodPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, maxWidth: 140 },
  periodText: { fontSize: 11.5, color: '#047857', fontWeight: '500', marginLeft: 5 },
  totalValue: { fontSize: 36, color: '#FFFFFF', fontWeight: '700', marginTop: 14 },
  totalStats: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 12 },
  totalStat: { flex: 1, paddingHorizontal: 6 },
  totalStatSep: { width: 1, height: 34, backgroundColor: '#A7F3D0' },
  totalStatValue: { fontSize: 16, color: INK, fontWeight: '700' },
  totalStatLabel: { fontSize: 11.5, color: '#475569', marginTop: 5 },

  trendCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, marginTop: 16, borderWidth: 1, borderColor: '#EEF2F8', ...cardShadow },
  trendHead: { flexDirection: 'row', alignItems: 'center' },
  trendEmpty: { fontSize: 12, color: '#64748B', marginTop: 12 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 150, marginTop: 10 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  barAmount: { fontSize: 9.5, color: '#64748B', marginBottom: 4 },
  bar: { width: 16, borderRadius: 6, backgroundColor: '#BFDBFE' },
  barToday: { backgroundColor: '#3B82F6' },
  barDay: { fontSize: 10.5, color: '#64748B', marginTop: 6 },
  barDate: { fontSize: 10, color: '#94A3B8', marginTop: 1 },
  barTodayText: { color: '#2563EB', fontWeight: '500' },
  weekNav: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  weekBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  weekBtnText: { fontSize: 12, color: '#2563EB', fontWeight: '500', marginHorizontal: 3 },
  weekBtnTextOff: { color: '#94A3B8' },

  detailRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#EEF2F8', ...cardShadow },
  detailValue: { fontSize: 14.5, color: INK, fontWeight: '700' },
  infoBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EAF2FF', borderRadius: 14, padding: 14, marginTop: 8, borderWidth: 1, borderColor: '#D5E4FB' },
  infoIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  infoText: { flex: 1, fontSize: 12.5, color: '#1E3A8A', lineHeight: 18 },

  // Transactions
  filter: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 16, height: 52, marginBottom: 10, borderWidth: 1, borderColor: '#E6ECF5', ...cardShadow },
  filterText: { flex: 1, fontSize: 13.5, color: INK, marginLeft: 12, fontWeight: '500' },
  filterMenu: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E6ECF5', marginTop: -4, marginBottom: 10, paddingVertical: 4, ...cardShadow },
  filterOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  filterOptionText: { fontSize: 13.5, color: '#334155' },
  filterOptionOn: { color: '#2563EB', fontWeight: '500' },
  historyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 12 },
  viewAll: { fontSize: 13, color: '#2563EB', fontWeight: '500' },
  txRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#EEF2F8', ...cardShadow },
  txDate: { fontSize: 11.5, color: '#64748B', marginTop: 4 },
  txAmount: { fontSize: 14.5, color: INK, fontWeight: '700' },
  txStatus: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginTop: 8 },
  txStatusText: { fontSize: 10.5, fontWeight: '500' },
  empty: { alignItems: 'center', paddingVertical: 44, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 15, color: INK, fontWeight: '500', marginTop: 14, textAlign: 'center' },
  emptySub: { fontSize: 12.5, color: '#64748B', marginTop: 6, textAlign: 'center' },
});

// The Transfer card keeps the styles it had.
const styles = StyleSheet.create({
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
});
