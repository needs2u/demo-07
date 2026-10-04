import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching,
// consistent with the rest of the app's image usage.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme/colors';
import {
  CalendarIcon,
  BriefcaseIcon,
  PhoneIcon,
  BarChartIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  StarIcon,
  StarEmptyIcon,
  ChevronRightIcon,
  FileTextIcon,
  BuildingIcon,
  WrenchIcon,
  SettingsIcon,
  MessageSquareIcon,
  UserIcon,
  MapPinIcon,
  CameraIcon,
  TicketIcon,
  InboxIcon,
  ClockIcon,
  ArrowLeftIcon,
  SendIcon,
  XCircleIcon,
  WalletIcon,
  ShieldIcon
} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { resolveImageUrl, getWorkerTickets, createWorkerTicket, getNetWorkerPayout } from '../lib/api';
import { DeleteAccountModal } from '../components/DeleteAccountModal';
import { useResponsive } from '../lib/useResponsive';

interface ProfileScreenProps {
  onNavigateTo: (screen: string) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ onNavigateTo }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker, bookings, isOnline, logout, refreshWorker, preferences } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      bookings: state.bookings,
      isOnline: state.isOnline,
      logout: state.logout,
      refreshWorker: state.refreshWorker,
      preferences: state.preferences,
    }))
  );
  const { t, tName } = useTranslation();
  const [activeTab, setActiveTab] = useState<'menu' | 'reviews' | 'performance'>('menu');
  const [deleteAccountModalVisible, setDeleteAccountModalVisible] = useState(false);

  // My Tickets modal state — starts on the raise-ticket form; "View All Tickets"
  // inside it switches to the tickets list without closing the modal.
  const [ticketsModalVisible, setTicketsModalVisible] = useState(false);
  const [ticketsModalView, setTicketsModalView] = useState<'form' | 'list'>('form');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketIssueType, setTicketIssueType] = useState('Payment');
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [tickets, setTickets] = useState<any[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketStatusFilter, setTicketStatusFilter] = useState<'All' | 'Open' | 'In Progress' | 'Resolved'>('All');
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);

  const ISSUE_TYPES = ['Payment', 'Booking', 'App Issue', 'Customer', 'Safety', 'Other'];
  const TICKET_STATUS_FILTERS: Array<'All' | 'Open' | 'In Progress' | 'Resolved'> = ['All', 'Open', 'In Progress', 'Resolved'];

  const fetchMyTickets = useCallback(async () => {
    if (!worker?._id) return;
    setTicketsLoading(true);
    try {
      const data = await getWorkerTickets(worker._id);
      setTickets(data);
    } catch (err) {
      console.log('Failed to fetch tickets', err);
    } finally {
      setTicketsLoading(false);
    }
  }, [worker?._id]);

  useEffect(() => {
    if (ticketsModalVisible) {
      fetchMyTickets();
    }
  }, [ticketsModalVisible, fetchMyTickets]);

  const getTicketStatusColor = (status: string) => {
    if (status === 'Resolved') return { bg: '#ECFDF5', text: COLORS.success };
    if (status === 'In Progress') return { bg: '#FFFBEB', text: '#D97706' };
    return { bg: COLORS.primaryLight, text: COLORS.primary };
  };

  const getTicketPriorityColor = (priority: string) => {
    if (priority === 'High' || priority === 'Urgent') return COLORS.danger;
    if (priority === 'Low') return COLORS.textMuted;
    return '#D97706';
  };

  const formatTicketDate = (value: string) => {
    const d = new Date(value);
    const diffMs = Date.now() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString();
  };

  const filteredTickets = ticketStatusFilter === 'All'
    ? tickets
    : tickets.filter((tk: any) => tk.status === ticketStatusFilter);

  const ticketCountForStatus = (statusFilter: 'All' | 'Open' | 'In Progress' | 'Resolved') =>
    statusFilter === 'All' ? tickets.length : tickets.filter((tk: any) => tk.status === statusFilter).length;

  const handleRaiseTicket = async () => {
    if (!ticketSubject.trim() || !ticketDescription.trim()) {
      Alert.alert('Incomplete form', 'Please fill in both subject and description.');
      return;
    }
    if (!worker?._id) {
      Alert.alert('Error', 'You must be logged in to raise a ticket.');
      return;
    }
    setIsSubmittingTicket(true);
    try {
      const ticket = await createWorkerTicket({
        subject: ticketSubject.trim(),
        description: ticketDescription.trim(),
        workerId: worker._id,
        issueType: ticketIssueType,
      });
      const ticketId = (ticket.id || '').substring(0, 8).toUpperCase();
      Alert.alert(
        'Ticket Submitted',
        `Your ticket has been submitted successfully.\n\nTicket ID: #${ticketId}`,
        [{ text: 'OK', onPress: () => { setTicketSubject(''); setTicketDescription(''); setTicketsModalView('list'); } }]
      );
      fetchMyTickets();
    } catch (err) {
      console.log('Error submitting ticket', err);
      Alert.alert('Error', 'Failed to submit ticket. Please try again.');
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);

  const handleLogout = () => {
    logout();
    onNavigateTo('Login');
  };

  const completedCount = worker?.completedJobs || 0;
  const workerRating = worker?.rating || 0;

  const servicesSub = worker?.subcategories?.length
    ? worker.subcategories.map(s => s.name).join(', ')
    : t('menu_services_empty');

  const languageDisplayName = t(`language_${preferences.language.toLowerCase()}`);

  // Unique icon bg colors per menu item
  const statusPill = (status?: string | null): { label: string; color: string; bg: string } | undefined => {
    if (!status) return undefined;
    if (status === 'Verified' || status === 'Approved') return { label: 'Verified', color: '#15803D', bg: '#DCFCE7' };
    if (status === 'Rejected') return { label: 'Rejected', color: '#B91C1C', bg: '#FEE2E2' };
    return { label: 'Pending', color: '#B45309', bg: '#FEF3C7' };
  };
  const kycStatus = worker?.isVerified ? 'Verified' : worker?.kyc?.status;

  const menuItems: Array<{ id: string; label: string; sub: string; icon: React.ReactNode; iconBg: string; screen?: string; action?: () => void; pill?: { label: string; color: string; bg: string } }> = [
    { id: 'applicationStatus', label: 'Application Status',  sub: worker?.isVerified ? 'All sections verified' : 'Track your KYC, bank & vehicle review', icon: <ShieldIcon color="#16A34A" size={19} />, iconBg: '#ECFDF5', screen: 'ApplicationStatus', pill: statusPill(worker?.isVerified ? 'Verified' : 'Pending') },
    { id: 'history',      label: t('menu_service_history'),  sub: t('menu_service_history_sub'),                    icon: <FileTextIcon color="#2E63E7" size={19} />,      iconBg: '#EEF3FE', screen: 'JobHistory' },
    { id: 'editProfile',  label: t('menu_edit_profile'),      sub: t('menu_edit_profile_sub'),                       icon: <UserIcon color="#7C3AED" size={19} />,          iconBg: '#F3EEFF', screen: 'EditProfile' },
    { id: 'kyc',          label: t('menu_kyc'),               sub: worker?.isVerified ? t('menu_kyc_verified') : (worker?.kyc?.status === 'Rejected' ? t('menu_kyc_rejected') : t('menu_kyc_pending')), icon: <FileTextIcon color="#16A34A" size={19} />, iconBg: '#ECFDF5', screen: 'Kyc', pill: statusPill(kycStatus) },
    { id: 'bank',         label: t('menu_bank'),              sub: !worker?.bankInfo ? t('menu_bank_sub') : worker.bankInfo.status === 'Verified' ? t('menu_bank_verified') : worker.bankInfo.status === 'Rejected' ? t('menu_bank_rejected') : t('menu_bank_pending'), icon: <BuildingIcon color={COLORS.primary} size={19} />, iconBg: '#DCE5F4', screen: 'BankInfo', pill: statusPill(worker?.bankInfo?.status) },
    { id: 'services',     label: t('menu_services'),          sub: servicesSub,                                      icon: <WrenchIcon color="#D97706" size={19} />,        iconBg: '#FFFBEB', screen: 'RegisteredServices' },
    { id: 'loan',         label: 'Loan Application',          sub: 'Apply for a loan through our lending partners',  icon: <WalletIcon color="#2563EB" size={19} />,        iconBg: '#EFF6FF', screen: 'LoanApplication' },
    { id: 'insurance',    label: 'Insurance Application',     sub: 'Register your interest for partner insurance',   icon: <ShieldIcon color="#059669" size={19} />,        iconBg: '#ECFDF5', screen: 'InsuranceApplication' },
    { id: 'myTickets',    label: 'My Tickets',                sub: 'Raise & track support tickets',                  icon: <TicketIcon color="#0891B2" size={19} />,        iconBg: '#ECFEFF', action: () => { setTicketsModalView('form'); setTicketsModalVisible(true); } },
    { id: 'settings',     label: t('settings_title'),         sub: languageDisplayName + (preferences.pushNotifications ? t('menu_settings_sub_on') : t('menu_settings_sub_off')), icon: <SettingsIcon color="#475569" size={19} />, iconBg: '#F1F5F9', screen: 'Settings' },
    // Was 'SupportChat' — no such screen exists in App.tsx's routing (the
    // real support screen is 'Support', rendered via UtilityScreens), so
    // this silently fell through to the default case (Dashboard) with the
    // tab bar gone too, since 'SupportChat' isn't in PartnerTabBar's list.
    { id: 'support',      label: t('menu_support'),           sub: t('menu_support_sub'),                            icon: <MessageSquareIcon color="#0891B2" size={19} />, iconBg: '#ECFEFF', screen: 'Support' }
  ];

  // The store also holds open jobs offered to every partner, so metrics only
  // count bookings actually assigned to this partner.
  const workerId = worker?._id || (worker as any)?.id;
  const myBookings = bookings.filter((b: any) => (b.workerId || b.worker?._id || b.worker?.id) === workerId);
  const isCancelled = (status?: string) => ['Cancelled', 'Rejected', 'Expired'].includes(status || '');
  const completedJobs = myBookings.filter(b => b.status === 'Completed');
  const cancelledJobs = myBookings.filter(b => isCancelled(b.status));
  const pendingJobs = myBookings.filter(b => b.status !== 'Completed' && !isCancelled(b.status));
  const finishedCount = completedJobs.length + cancelledJobs.length;
  const completionRate = finishedCount > 0 ? Math.round((completedJobs.length / finishedCount) * 100) : 0;

  // Ratings come from the customer's review of each completed job
  const ratedBookings = completedJobs.filter(b => b.rating);
  const starCounts = [5, 4, 3, 2, 1].map(stars => ({
    stars,
    count: ratedBookings.filter(b => Math.round(Number(b.rating)) === stars).length,
  }));
  const averageRating = workerRating || (ratedBookings.length
    ? ratedBookings.reduce((sum, b) => sum + Number(b.rating), 0) / ratedBookings.length
    : 0);
  const satisfiedCount = ratedBookings.filter(b => Number(b.rating) >= 4).length;
  const csat = ratedBookings.length > 0 ? Math.round((satisfiedCount / ratedBookings.length) * 100) : null;

  // Time from starting a job (OTP verified) to marking it complete
  const jobDurations = completedJobs
    .map((b: any) => (b.startedAt && b.completedAt ? new Date(b.completedAt).getTime() - new Date(b.startedAt).getTime() : NaN))
    .filter(ms => Number.isFinite(ms) && ms > 0 && ms < 7 * 24 * 60 * 60 * 1000);
  const avgJobMinutes = jobDurations.length
    ? Math.round(jobDurations.reduce((sum, ms) => sum + ms, 0) / jobDurations.length / 60000)
    : null;
  const avgJobTimeLabel = avgJobMinutes === null
    ? '--'
    : avgJobMinutes < 60 ? `${avgJobMinutes} min` : `${Math.floor(avgJobMinutes / 60)}h ${avgJobMinutes % 60}m`;

  // Earnings summary: net payouts (same calculation as the Earnings screen)
  const [earningsPeriod, setEarningsPeriod] = useState<'month' | 'lastMonth' | 'all'>('month');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const PERIOD_LABELS = { month: 'This Month', lastMonth: 'Last Month', all: 'All Time' } as const;
  const isInPeriod = (b: any) => {
    if (earningsPeriod === 'all') return true;
    const when = new Date(b.completedAt || b.updatedAt || b.createdAt);
    if (Number.isNaN(when.getTime())) return false;
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth() - (earningsPeriod === 'lastMonth' ? 1 : 0), 1);
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
    return when >= monthStart && when < monthEnd;
  };
  const periodCompleted = completedJobs.filter(isInPeriod);
  const totalEarnings = periodCompleted.reduce((sum, b) => sum + getNetWorkerPayout(b), 0);
  // Tips and priority charges customers add on top of the job price
  const tipsAndExtras = periodCompleted.reduce((sum, b: any) => sum + (Number(b.priorityFee) || 0), 0);
  // Expected payout from jobs accepted but not finished yet
  const pendingEarnings = pendingJobs.reduce((sum, b) => sum + getNetWorkerPayout(b), 0);
  const rupees = (amount: number) => `₹${amount.toFixed(2)}`;

  const STAR_TONES: Record<number, { color: string; bg: string }> = {
    5: { color: '#16A34A', bg: '#F0FDF4' },
    4: { color: '#2E63E7', bg: '#EFF6FF' },
    3: { color: '#D97706', bg: '#FFFBEB' },
    2: { color: '#EA580C', bg: '#FFF7ED' },
    1: { color: '#E4483D', bg: '#FEF2F2' },
  };

  return (
    <View style={styles.container}>

      {/* ── Tab Header ── */}
      <View style={[styles.tabHeader, centerOnTablet]}>
        {[
          { id: 'menu' as const, label: t('profile_tab_my_profile') },
          { id: 'reviews' as const, label: t('profile_tab_reviews') },
          { id: 'performance' as const, label: t('profile_tab_performance') }
        ].map(tab => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tabBtn, activeTab === tab.id ? styles.tabBtnActive : null]}
            onPress={() => setActiveTab(tab.id)}
          >
            <Text style={[styles.tabText, activeTab === tab.id ? styles.tabTextActive : null]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ==========================================
          TAB 1: CORE PROFILE / MENU LISTS
          ========================================== */}
      {activeTab === 'menu' && (
        <ScrollView
          style={[styles.scroll, centerOnTablet]}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          
          {/* ── Hero Profile Card ── */}
          <LinearGradient
            colors={['#2456D6', '#14336B']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.pfHero}
          >
            <View style={styles.pfHeroDeco} />
            <View style={styles.pfHeroRow}>
              <TouchableOpacity
                onPress={() => onNavigateTo('EditProfile')}
                style={styles.pfAvatarWrap}
                activeOpacity={0.85}
              >
                <View style={styles.pfAvatar}>
                  {worker?.avatar && worker.avatar.length > 5 ? (
                    <Image source={{ uri: resolveImageUrl(worker.avatar) }} style={styles.pfAvatarImage} />
                  ) : (
                    <UserIcon color={COLORS.textMuted} size={40} />
                  )}
                </View>
                <View style={[styles.pfOnlineDot, { backgroundColor: isOnline ? '#22C55E' : '#94A3B8' }]} />
                <View style={styles.pfCameraBadge}>
                  <CameraIcon color="#fff" size={11} />
                </View>
              </TouchableOpacity>

              <View style={styles.pfInfo}>
                <View style={styles.pfNameRow}>
                  <Text style={styles.pfName} numberOfLines={1}>{worker?.name || t('profile_worker_name_fallback')}</Text>
                  <TouchableOpacity style={styles.pfEditBtn} onPress={() => onNavigateTo('EditProfile')} activeOpacity={0.8}>
                    <Text style={styles.pfEditText}>Edit</Text>
                  </TouchableOpacity>
                </View>
                {/* Only shown once KYC is actually verified */}
                {worker?.isVerified && (
                  <View style={styles.pfVerifiedPill}>
                    <CheckCircleIcon color="#FFFFFF" size={12} />
                    <Text style={styles.pfVerifiedText}>Verified Partner</Text>
                  </View>
                )}
                <View style={styles.pfContactRow}>
                  <PhoneIcon color="#BFD3FF" size={13} />
                  <Text style={styles.pfContactText}>{worker?.phone || t('profile_phone_fallback')}</Text>
                </View>
                {worker?.address ? (
                  <View style={styles.pfContactRow}>
                    <MapPinIcon color="#BFD3FF" size={13} />
                    <Text style={styles.pfContactText} numberOfLines={2}>{worker.address}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </LinearGradient>

          {/* ── Stats Strip ── */}
          <View style={styles.pfStats}>
            {[
              { icon: <CalendarIcon color={COLORS.accent} size={18} />, value: String(worker?.experienceYears || 0), label: 'Years Experience' },
              { icon: <StarIcon color="#F59E0B" size={18} />, value: workerRating.toFixed(1), label: t('profile_rating') },
              { icon: <BriefcaseIcon color={COLORS.accent} size={18} />, value: String(completedCount), label: t('profile_jobs_done') },
            ].map((stat, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <View style={styles.pfStatDivider} />}
                <View style={styles.pfStat}>
                  <View style={styles.pfStatIcon}>{stat.icon}</View>
                  <Text style={styles.pfStatValue}>{stat.value}</Text>
                  <Text style={styles.pfStatLabel}>{stat.label}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>

          {/* ── Navigation Menu ── */}
          {menuItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.pfMenuCard}
              onPress={() => item.action ? item.action() : (item.screen ? onNavigateTo(item.screen) : null)}
              activeOpacity={0.75}
            >
              <View style={[styles.pfMenuIcon, { backgroundColor: item.iconBg }]}>
                {item.icon}
              </View>
              <View style={styles.pfMenuText}>
                <Text style={styles.pfMenuLabel}>{item.label}</Text>
                <Text style={styles.pfMenuSub} numberOfLines={1}>{item.sub}</Text>
              </View>
              {item.pill ? (
                <View style={[styles.pfPill, { backgroundColor: item.pill.bg }]}>
                  <Text style={[styles.pfPillText, { color: item.pill.color }]}>{item.pill.label}</Text>
                </View>
              ) : null}
              <ChevronRightIcon color={COLORS.textMuted} size={16} />
            </TouchableOpacity>
          ))}

          {/* ── Log Out ── */}
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
            <Text style={styles.logoutIcon}>⎋</Text>
            <Text style={styles.logoutText}>{t('profile_logout')}</Text>
          </TouchableOpacity>

          {/* ── Delete Account ── */}
          <TouchableOpacity
            style={styles.deleteAccountBtn}
            onPress={() => setDeleteAccountModalVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.deleteAccountText}>Delete Account</Text>
          </TouchableOpacity>

        </ScrollView>
      )}

      <DeleteAccountModal
        visible={deleteAccountModalVisible}
        onClose={() => setDeleteAccountModalVisible(false)}
      />

      {/* My Tickets Modal — raise-ticket form, with a "View All Tickets" button
          that switches to the tickets list in place, without closing the modal. */}
      <Modal
        visible={ticketsModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setTicketsModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.ticketModalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.ticketModalCard}>
            <View style={styles.ticketModalHeaderRow}>
              <View style={styles.badgeRow}>
                <View style={styles.ticketIconBg}>
                  <TicketIcon color="#0891B2" size={20} />
                </View>
                <Text style={styles.ticketModalTitle}>
                  {ticketsModalView === 'form' ? 'Raise a Ticket' : 'My Tickets'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setTicketsModalVisible(false)} style={styles.ticketCloseBtn}>
                <XCircleIcon color={COLORS.textMuted} size={22} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {ticketsModalView === 'form' ? (
                <View>
                  <Text style={styles.ticketModalSub}>Tell us what's going on and we'll get back to you shortly.</Text>

                  <Text style={styles.label}>Issue Type</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                    {ISSUE_TYPES.map((type) => {
                      const isActive = ticketIssueType === type;
                      return (
                        <TouchableOpacity
                          key={type}
                          onPress={() => setTicketIssueType(type)}
                          style={[styles.issueChip, isActive ? styles.issueChipActive : null]}
                        >
                          <Text style={[styles.issueChipText, isActive ? styles.issueChipTextActive : null]}>{type}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <Text style={styles.label}>Subject</Text>
                  <View style={styles.inputWrap}>
                    <TextInput
                      value={ticketSubject}
                      onChangeText={setTicketSubject}
                      placeholder="E.g. Payment not received"
                      placeholderTextColor="#94a3b8"
                      style={styles.textInput}
                    />
                  </View>

                  <Text style={styles.label}>Description</Text>
                  <View style={[styles.inputWrap, { height: 110 }]}>
                    <TextInput
                      value={ticketDescription}
                      onChangeText={setTicketDescription}
                      placeholder="Describe the issue in detail..."
                      placeholderTextColor="#94a3b8"
                      style={[styles.textInput, { height: '100%', textAlignVertical: 'top' }]}
                      multiline
                    />
                  </View>

                  <TouchableOpacity
                    onPress={handleRaiseTicket}
                    disabled={isSubmittingTicket || !ticketSubject.trim() || !ticketDescription.trim()}
                    style={[
                      styles.submitBtn,
                      { backgroundColor: (!ticketSubject.trim() || !ticketDescription.trim()) ? '#CBD5E1' : COLORS.primary }
                    ]}
                  >
                    {isSubmittingTicket ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <SendIcon color="#fff" size={16} />
                        <Text style={[styles.submitText, { marginLeft: 8 }]}>Submit Ticket</Text>
                      </View>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setTicketsModalView('list')}
                    style={styles.viewAllBtn}
                  >
                    <Text style={styles.viewAllBtnText}>
                      View All Tickets{tickets.length > 0 ? ` (${tickets.length})` : ''}
                    </Text>
                  </TouchableOpacity>

                  {Platform.OS === 'ios' && <View style={{ height: 24 }} />}
                </View>
              ) : (
                <View>
                  <TouchableOpacity
                    onPress={() => setTicketsModalView('form')}
                    style={styles.backToFormBtn}
                  >
                    <ArrowLeftIcon color={COLORS.primary} size={16} />
                    <Text style={styles.backToFormText}>Raise New Ticket</Text>
                  </TouchableOpacity>

                  {tickets.length > 0 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                      {TICKET_STATUS_FILTERS.map((filter) => {
                        const isActive = ticketStatusFilter === filter;
                        const count = ticketCountForStatus(filter);
                        return (
                          <TouchableOpacity
                            key={filter}
                            onPress={() => setTicketStatusFilter(filter)}
                            style={[styles.issueChip, isActive ? styles.issueChipActive : null]}
                          >
                            <Text style={[styles.issueChipText, isActive ? styles.issueChipTextActive : null]}>
                              {filter} ({count})
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  )}

                  {ticketsLoading ? (
                    <View style={styles.ticketEmptyState}>
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    </View>
                  ) : tickets.length === 0 ? (
                    <View style={styles.ticketEmptyState}>
                      <InboxIcon color="#CBD5E1" size={28} />
                      <Text style={styles.ticketEmptyTitle}>No tickets raised yet</Text>
                      <Text style={styles.ticketEmptySub}>Tickets you raise will show up here with their status.</Text>
                    </View>
                  ) : filteredTickets.length === 0 ? (
                    <View style={styles.ticketEmptyState}>
                      <Text style={styles.ticketEmptySub}>No {ticketStatusFilter.toLowerCase()} tickets.</Text>
                    </View>
                  ) : (
                    <View>
                      {filteredTickets.map((ticket: any) => {
                        const statusColors = getTicketStatusColor(ticket.status);
                        const wasUpdated = ticket.updatedAt && ticket.updatedAt !== ticket.createdAt;
                        return (
                          <TouchableOpacity
                            key={ticket.id}
                            activeOpacity={0.85}
                            onPress={() => setSelectedTicket(ticket)}
                            style={styles.ticketListCard}
                          >
                            <View style={styles.ticketListCardTopRow}>
                              <View style={{ flex: 1, marginRight: 8 }}>
                                <Text style={styles.ticketListSubject} numberOfLines={1}>{ticket.subject}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                                  <Text style={styles.ticketListIssueType}>{ticket.issueType}</Text>
                                  {ticket.priority ? (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 8 }}>
                                      <View style={[styles.priorityDot, { backgroundColor: getTicketPriorityColor(ticket.priority) }]} />
                                      <Text style={styles.ticketListPriority}>{ticket.priority} priority</Text>
                                    </View>
                                  ) : null}
                                </View>
                              </View>
                              <View style={[styles.statusBadge, { backgroundColor: statusColors.bg }]}>
                                <Text style={[styles.statusBadgeText, { color: statusColors.text }]}>{ticket.status}</Text>
                              </View>
                            </View>
                            <Text style={styles.ticketListDesc} numberOfLines={2}>{ticket.description}</Text>
                            <View style={styles.ticketListFooterRow}>
                              <Text style={styles.ticketListMeta}>#{(ticket.id || '').substring(0, 8).toUpperCase()}</Text>
                              <Text style={styles.ticketListMeta}>
                                {wasUpdated ? `Updated ${formatTicketDate(ticket.updatedAt)}` : formatTicketDate(ticket.createdAt)}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}

                  {Platform.OS === 'ios' && <View style={{ height: 24 }} />}
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Ticket Detail Modal */}
      <Modal
        visible={!!selectedTicket}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setSelectedTicket(null)}
      >
        <View style={styles.ticketDetailBackdrop}>
          <View style={styles.ticketDetailCard}>
            {selectedTicket && (
              <>
                <View style={styles.ticketDetailHeaderRow}>
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <Text style={styles.ticketListMeta}>#{(selectedTicket.id || '').substring(0, 8).toUpperCase()}</Text>
                    <Text style={styles.ticketDetailSubject}>{selectedTicket.subject}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedTicket(null)}>
                    <XCircleIcon color={COLORS.textMuted} size={22} />
                  </TouchableOpacity>
                </View>

                <View style={styles.ticketDetailBadgeRow}>
                  <View style={[styles.statusBadge, { backgroundColor: getTicketStatusColor(selectedTicket.status).bg }]}>
                    <Text style={[styles.statusBadgeText, { color: getTicketStatusColor(selectedTicket.status).text }]}>{selectedTicket.status}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: '#F1F5F9', flexDirection: 'row', alignItems: 'center' }]}>
                    <View style={[styles.priorityDot, { backgroundColor: getTicketPriorityColor(selectedTicket.priority), marginRight: 5 }]} />
                    <Text style={styles.statusBadgeText}>{selectedTicket.priority || 'Medium'} priority</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: '#F1F5F9' }]}>
                    <Text style={styles.statusBadgeText}>{selectedTicket.issueType}</Text>
                  </View>
                </View>

                <Text style={styles.label}>Description</Text>
                <View style={styles.ticketDetailDescBox}>
                  <Text style={styles.ticketDetailDescText}>{selectedTicket.description}</Text>
                </View>

                <View style={styles.ticketDetailFooterRow}>
                  <View>
                    <Text style={styles.ticketDetailFooterLabel}>Raised on</Text>
                    <Text style={styles.ticketDetailFooterVal}>{new Date(selectedTicket.createdAt).toLocaleString()}</Text>
                  </View>
                  {selectedTicket.updatedAt && selectedTicket.updatedAt !== selectedTicket.createdAt && (
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.ticketDetailFooterLabel}>Last updated</Text>
                      <Text style={styles.ticketDetailFooterVal}>{new Date(selectedTicket.updatedAt).toLocaleString()}</Text>
                    </View>
                  )}
                </View>

                {selectedTicket.status !== 'Resolved' && (
                  <View style={styles.ticketDetailNote}>
                    <ClockIcon color={COLORS.primary} size={14} />
                    <Text style={styles.ticketDetailNoteText}>
                      Our support team will get back to you soon on this ticket.
                    </Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* ==========================================
          TAB 2: RATINGS & REVIEWS BREAKDOWN
          ========================================== */}
      {activeTab === 'reviews' && (
        <ScrollView
          style={[styles.scroll, centerOnTablet]}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          
          {/* Overall rating */}
          <LinearGradient
            colors={['#2456D6', '#14336B']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.rvHero}
          >
            <View style={styles.rvStarBadge}>
              <StarIcon color="#F59E0B" size={30} />
            </View>
            <View style={styles.rvHeroScore}>
              <Text style={styles.rvHeroValue}>{averageRating.toFixed(1)}</Text>
              <Text style={styles.rvHeroLabel}>Overall Rating</Text>
            </View>
            <View style={styles.rvHeroStars}>
              <View style={styles.rvStarRow}>
                {[...Array(5)].map((_, i) => (
                  <StarIcon key={i} color={i < Math.round(averageRating) ? '#F59E0B' : 'rgba(255,255,255,0.35)'} size={18} />
                ))}
              </View>
              <Text style={styles.rvHeroLabel}>
                Based on {ratedBookings.length} {ratedBookings.length === 1 ? 'review' : 'reviews'}
              </Text>
            </View>
          </LinearGradient>

          {/* Reviews per star rating */}
          <View style={styles.rvCountsRow}>
            {starCounts.map(({ stars, count }) => (
              <View key={stars} style={[styles.rvCountBox, { backgroundColor: STAR_TONES[stars].bg }]}>
                <Text style={[styles.rvCountValue, { color: STAR_TONES[stars].color }]}>{count}</Text>
                <View style={styles.rvCountStars}>
                  <Text style={styles.rvCountStarsText}>{stars}</Text>
                  <StarIcon color={STAR_TONES[stars].color} size={10} />
                </View>
                <Text style={styles.rvCountLabel}>{count === 1 ? 'Review' : 'Reviews'}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.pmSectionTitle}>Customer Reviews</Text>

          {ratedBookings.length === 0 && (
            <View style={styles.rvEmpty}>
              <View style={styles.rvEmptyArt}>
                <View style={styles.rvEmptyBubble}>
                  <MessageSquareIcon color={COLORS.accent} size={34} />
                </View>
                <View style={styles.rvEmptyStar}>
                  <StarIcon color="#F59E0B" size={14} />
                </View>
              </View>
              <Text style={styles.rvEmptyTitle}>{t('reviews_no_reviews_title')}</Text>
              <Text style={styles.rvEmptySub}>Complete more jobs to receive reviews from customers.</Text>
            </View>
          )}
          {ratedBookings.map(b => {
            const serviceName = tName(b.subcategory?.id, b.serviceName || b.subcategory?.name || b.subcategory?.title || t('dash_service_fallback'));
            const amount = b.totalAmount ? `₹${Number(b.totalAmount).toFixed(2)}` : null;
            const address = typeof b.address === 'object'
              ? `${(b.address as any)?.street || ''} ${(b.address as any)?.city || ''}`.trim()
              : b.address || null;
            return (
              <View key={b._id} style={styles.reviewCard}>

                {/* ── Top: Customer + Stars ── */}
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewAvatarPlaceholder}>
                    <Text style={styles.reviewAvatarInitial}>{(b.user?.name || 'C')[0].toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.reviewCustName}>{b.user?.name || t('dash_customer_fallback')}</Text>
                    {b.user?.phone ? <Text style={styles.reviewCustPhone}>{b.user.phone}</Text> : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <View style={styles.starsRowCompact}>
                      {[...Array(5)].map((_, i) => (
                        i < (b.rating || 0) ? (
                          <StarIcon key={i} color={COLORS.warning} size={13} />
                        ) : (
                          <StarEmptyIcon key={i} color={COLORS.textMuted} size={13} />
                        )
                      ))}
                    </View>
                    <Text style={styles.reviewRatingNum}>{Number(b.rating || 0).toFixed(1)} / 5.0</Text>
                  </View>
                </View>

                {/* ── Service Tag + Amount ── */}
                <View style={styles.reviewServiceRow}>
                  <View style={styles.reviewServiceBadge}>
                    <Text style={styles.reviewServiceBadgeText}>{serviceName}</Text>
                  </View>
                  {amount ? (
                    <View style={styles.reviewAmountBadge}>
                      <Text style={styles.reviewAmountText}>{amount}</Text>
                    </View>
                  ) : null}
                </View>

                {/* ── Date / Time ── */}
                <View style={styles.reviewMetaRow}>
                  <Text style={styles.reviewMetaText}>
                    {b.date || '—'}{b.time ? `  ·  ${b.time}` : ''}
                  </Text>
                </View>

                {/* ── Address ── */}
                {address ? (
                  <View style={styles.reviewMetaRow}>
                    <Text style={styles.reviewMetaIcon}>📍</Text>
                    <Text style={styles.reviewMetaText} numberOfLines={2}>{address}</Text>
                  </View>
                ) : null}

                {/* ── Review Quote ── */}
                <View style={styles.reviewCommentBox}>
                  <Text style={styles.reviewComment}>"{b.review || t('reviews_great_service_fallback')}"</Text>
                </View>

              </View>
            );
          })}

        </ScrollView>
      )}

      {/* ==========================================
          TAB 3: REPUTATION PERFORMANCE DASHBOARD
          ========================================== */}
      {activeTab === 'performance' && (
        <ScrollView
          style={[styles.scroll, centerOnTablet]}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          
          {/* ── Overview ── */}
          <View style={styles.pmOverview}>
            <View style={styles.pmOverviewHead}>
              <View style={styles.pmOverviewIcon}>
                <BarChartIcon color={COLORS.accent} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pmOverviewTitle}>Performance Overview</Text>
                <Text style={styles.pmOverviewSub}>Your job completion and earnings at a glance</Text>
              </View>
            </View>
            {/* "On Time" from the design is not shown: booking times are stored
                as free text ("Tomorrow", "9:00 AM - 11:00 AM"), so arrival
                punctuality cannot be measured reliably. Average rating is
                shown in that slot instead. */}
            <View style={styles.pmOverviewRow}>
              {[
                { value: String(myBookings.length), label: 'Total Jobs' },
                { value: `${completionRate}%`, label: 'Completion Rate' },
                { value: ratedBookings.length ? averageRating.toFixed(1) : '--', label: 'Avg Rating' },
                { value: csat === null ? '--' : `${csat}%`, label: 'Customer Satisfaction' },
              ].map((m, idx) => (
                <React.Fragment key={m.label}>
                  {idx > 0 && <View style={styles.pmOverviewDivider} />}
                  <View style={styles.pmOverviewItem}>
                    <Text style={styles.pmOverviewValue}>{m.value}</Text>
                    <Text style={styles.pmOverviewLabel}>{m.label}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </View>

          {/* ── Job Statistics ── */}
          <Text style={styles.pmSectionTitle}>Job Statistics</Text>
          <View style={styles.pmGrid}>
            {[
              { label: 'Completed Jobs', value: String(completedJobs.length), icon: <CheckCircleIcon color="#16A34A" size={20} />, bg: '#ECFDF5', screen: 'JobHistory' },
              { label: 'Cancelled Jobs', value: String(cancelledJobs.length), icon: <XCircleIcon color="#E4483D" size={20} />, bg: '#FEF2F2', screen: 'JobHistory' },
              { label: 'Pending Jobs', value: String(pendingJobs.length), icon: <ClockIcon color="#D97706" size={20} />, bg: '#FFFBEB', screen: 'ActiveJobs' },
              { label: 'Avg. Completion Time', value: avgJobTimeLabel, icon: <ClockIcon color="#7C3AED" size={20} />, bg: '#F5F3FF', screen: 'JobHistory' },
            ].map(card => (
              <TouchableOpacity key={card.label} style={styles.pmStatCard} onPress={() => onNavigateTo(card.screen)} activeOpacity={0.75}>
                <View style={[styles.pmStatIcon, { backgroundColor: card.bg }]}>{card.icon}</View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pmStatLabel} numberOfLines={1}>{card.label}</Text>
                  <Text style={styles.pmStatValue}>{card.value}</Text>
                </View>
                <ChevronRightIcon color={COLORS.textMuted} size={14} />
              </TouchableOpacity>
            ))}
          </View>

          {/* ── Earnings Summary ── */}
          <Text style={styles.pmSectionTitle}>Earnings Summary</Text>
          <View style={styles.pmEarnCard}>
            <View style={styles.pmEarnHead}>
              <View style={styles.pmEarnIcon}>
                <WalletIcon color="#16A34A" size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pmEarnLabel}>Total Earnings</Text>
                <Text style={styles.pmEarnTotal}>{rupees(totalEarnings)}</Text>
              </View>
              <View>
                <TouchableOpacity style={styles.pmPeriodBtn} onPress={() => setPeriodMenuOpen(open => !open)} activeOpacity={0.8}>
                  <CalendarIcon color={COLORS.textPrimary} size={13} />
                  <Text style={styles.pmPeriodText}>{PERIOD_LABELS[earningsPeriod]}</Text>
                  <ChevronDownIcon color={COLORS.textPrimary} size={13} />
                </TouchableOpacity>
                {periodMenuOpen && (
                  <View style={styles.pmPeriodMenu}>
                    {(Object.keys(PERIOD_LABELS) as Array<keyof typeof PERIOD_LABELS>).map(key => (
                      <TouchableOpacity
                        key={key}
                        style={styles.pmPeriodOption}
                        onPress={() => { setEarningsPeriod(key); setPeriodMenuOpen(false); }}
                      >
                        <Text style={[styles.pmPeriodOptionText, key === earningsPeriod && styles.pmPeriodOptionActive]}>
                          {PERIOD_LABELS[key]}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            </View>

            <View style={styles.pmEarnRow}>
              {[
                { value: String(periodCompleted.length), label: 'Jobs Completed' },
                { value: rupees(pendingEarnings), label: 'Pending' },
                { value: rupees(tipsAndExtras), label: 'Tips & Extras' },
              ].map((col, idx) => (
                <React.Fragment key={col.label}>
                  {idx > 0 && <View style={styles.pmOverviewDivider} />}
                  <View style={styles.pmEarnCol}>
                    <Text style={styles.pmEarnColValue}>{col.value}</Text>
                    <Text style={styles.pmEarnColLabel}>{col.label}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>

            <TouchableOpacity style={styles.pmEarnNote} onPress={() => onNavigateTo('Earnings')} activeOpacity={0.8}>
              <View style={styles.pmEarnNoteIcon}>
                <Text style={styles.pmEarnNoteIconText}>i</Text>
              </View>
              <Text style={styles.pmEarnNoteText}>
                {totalEarnings > 0
                  ? 'Net of GST, convenience and platform fees. Tap to see every payout.'
                  : 'Your earnings will appear here once you complete jobs.'}
              </Text>
              <ChevronRightIcon color={COLORS.textMuted} size={14} />
            </TouchableOpacity>
          </View>

        </ScrollView>
      )}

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
    padding: 14,
    paddingBottom: 48,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    paddingVertical: 16,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: '#FECACA',
    elevation: 1,
    shadowColor: '#E4483D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  logoutIcon: {
    fontSize: 18,
    color: '#DC2626',
    marginRight: 8,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.2,
  },
  deleteAccountBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginBottom: 20,
  },
  deleteAccountText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  starsRowCompact: {
    flexDirection: 'row',
    gap: 2,
  },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  reviewAvatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#B8CBE5',
  },
  reviewAvatarInitial: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.primary,
  },
  reviewCustName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  reviewCustPhone: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  reviewRatingNum: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: 3,
  },
  reviewServiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  reviewServiceBadge: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#B8CBE5',
  },
  reviewServiceBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  reviewAmountBadge: {
    backgroundColor: '#ECFDF5',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#6EE7B7',
  },
  reviewAmountText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#065F46',
  },
  reviewMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  reviewMetaIcon: {
    fontSize: 12,
    marginRight: 6,
    marginTop: 1,
  },
  reviewMetaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: 17,
    fontWeight: '500',
  },
  reviewCommentBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
  },
  reviewComment: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  ticketModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  ticketModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '85%',
  },
  ticketModalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ticketIconBg: {
    backgroundColor: '#ECFEFF',
    padding: 8,
    borderRadius: 12,
    marginRight: 12,
  },
  ticketModalTitle: {
    color: COLORS.textPrimary,
    fontWeight: '800',
    fontSize: 18,
  },
  ticketCloseBtn: {
    padding: 2,
  },
  ticketModalSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  label: {
    color: COLORS.textSecondary,
    fontWeight: '600',
    fontSize: 13,
    marginBottom: 6,
  },
  inputWrap: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  textInput: {
    color: '#1E293B',
    fontSize: 14,
    fontWeight: '500',
  },
  issueChip: {
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  issueChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  issueChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  issueChipTextActive: {
    color: COLORS.primary,
  },
  submitBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  submitText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  viewAllBtn: {
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  viewAllBtnText: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: 14,
  },
  backToFormBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: 14,
  },
  backToFormText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 12,
    marginLeft: 4,
  },
  ticketEmptyState: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 18,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketEmptyTitle: {
    color: COLORS.textSecondary,
    fontWeight: '700',
    fontSize: 14,
    marginTop: 10,
    textAlign: 'center',
  },
  ticketEmptySub: {
    color: COLORS.textMuted,
    fontWeight: '500',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  ticketListCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  ticketListCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  ticketListSubject: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 14,
  },
  ticketListIssueType: {
    color: COLORS.primary,
    fontWeight: '600',
    fontSize: 12,
  },
  ticketListPriority: {
    color: COLORS.textMuted,
    fontWeight: '700',
    fontSize: 10,
    marginLeft: 4,
  },
  ticketListDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 10,
  },
  ticketListFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    paddingTop: 10,
  },
  ticketListMeta: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  priorityDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  ticketDetailBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  ticketDetailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    width: '100%',
    maxWidth: 420,
  },
  ticketDetailHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  ticketDetailSubject: {
    color: COLORS.textPrimary,
    fontWeight: '800',
    fontSize: 16,
    marginTop: 2,
  },
  ticketDetailBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  ticketDetailDescBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  ticketDetailDescText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
  ticketDetailFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    paddingTop: 12,
  },
  ticketDetailFooterLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  ticketDetailFooterVal: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  ticketDetailNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 16,
  },
  ticketDetailNoteText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },

  // ── Tab switcher (pill) ──
  tabHeader: {
    flexDirection: 'row',
    backgroundColor: '#EEF2F9',
    borderRadius: 999,
    padding: 4,
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 2,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 999,
  },
  tabBtnActive: {
    backgroundColor: '#1F4FD1',
    shadowColor: '#1F4FD1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  // ── My Profile ──
  pfHero: {
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
    marginBottom: 14,
  },
  pfHeroDeco: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    right: -50,
    top: -70,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  pfHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pfAvatarWrap: {
    width: 92,
    height: 92,
  },
  pfAvatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#E8EEF9',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pfAvatarImage: {
    width: '100%',
    height: '100%',
  },
  pfOnlineDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  pfCameraBadge: {
    position: 'absolute',
    bottom: 2,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#1F4FD1',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pfInfo: {
    flex: 1,
    marginLeft: 14,
  },
  pfNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pfName: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    marginRight: 8,
  },
  pfEditBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  pfEditText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pfVerifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 6,
  },
  pfVerifiedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  pfContactRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 8,
  },
  pfContactText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#E5ECFF',
    marginLeft: 6,
  },
  pfStats: {
    flexDirection: 'row',
    backgroundColor: '#F6F8FD',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    marginBottom: 16,
  },
  pfStat: {
    flex: 1,
    alignItems: 'center',
  },
  pfStatIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  pfStatValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  pfStatLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  pfStatDivider: {
    width: 1,
    backgroundColor: COLORS.border,
    marginVertical: 6,
  },
  pfMenuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
    shadowColor: '#14336B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  pfMenuIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  pfMenuText: {
    flex: 1,
    marginRight: 8,
  },
  pfMenuLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pfMenuSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  pfPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 8,
  },
  pfPillText: {
    fontSize: 11,
    fontWeight: '800',
  },

  // ── Ratings & Reviews ──
  rvHero: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    padding: 18,
    marginBottom: 12,
  },
  rvStarBadge: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#FFF7E0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rvHeroScore: {
    marginRight: 12,
  },
  rvHeroValue: {
    fontSize: 34,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  rvHeroLabel: {
    fontSize: 12,
    color: '#DCE6FF',
    marginTop: 2,
  },
  rvHeroStars: {
    flex: 1,
    alignItems: 'flex-end',
  },
  rvStarRow: {
    flexDirection: 'row',
    gap: 3,
  },
  rvCountsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  rvCountBox: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rvCountValue: {
    fontSize: 20,
    fontWeight: '900',
  },
  rvCountStars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 4,
  },
  rvCountStarsText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  rvCountLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rvEmpty: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  rvEmptyArt: {
    width: 96,
    height: 84,
    marginBottom: 14,
  },
  rvEmptyBubble: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: '#EAF1FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rvEmptyStar: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#EAF1FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rvEmptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  rvEmptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },

  // ── Performance ──
  pmSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 14,
    marginBottom: 10,
  },
  pmOverview: {
    backgroundColor: '#F6F9FF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE6FA',
    overflow: 'hidden',
  },
  pmOverviewHead: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  pmOverviewIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E3ECFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  pmOverviewTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  pmOverviewSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  pmOverviewRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
  },
  pmOverviewItem: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  pmOverviewDivider: {
    width: 1,
    backgroundColor: COLORS.border,
    marginVertical: 4,
  },
  pmOverviewValue: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  pmOverviewLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  pmGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  pmStatCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  pmStatIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  pmStatLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  pmStatValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  pmEarnCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#CDEFD9',
  },
  pmEarnHead: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FBF4',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 14,
    zIndex: 2,
  },
  pmEarnIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  pmEarnLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  pmEarnTotal: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  pmPeriodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pmPeriodText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pmPeriodMenu: {
    position: 'absolute',
    top: 34,
    right: 0,
    width: 130,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  pmPeriodOption: {
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  pmPeriodOptionText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  pmPeriodOptionActive: {
    color: '#1F4FD1',
    fontWeight: '800',
  },
  pmEarnRow: {
    flexDirection: 'row',
    paddingVertical: 14,
  },
  pmEarnCol: {
    flex: 1,
    alignItems: 'center',
  },
  pmEarnColValue: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  pmEarnColLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  pmEarnNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F7FD',
    borderRadius: 12,
    margin: 12,
    marginTop: 0,
    padding: 12,
  },
  pmEarnNoteIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#1F4FD1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  pmEarnNoteIconText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  pmEarnNoteText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginRight: 6,
  },

});
