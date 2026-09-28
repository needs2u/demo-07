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
import { COLORS } from '../theme/colors';
import { Card, Badge, Button } from '../components/UI';
import {
  StarIcon,
  StarEmptyIcon,
  ChevronRightIcon,
  FileTextIcon,
  BuildingIcon,
  WrenchIcon,
  SettingsIcon,
  MessageSquareIcon,
  UserIcon,
  CheckIcon,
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
import { resolveImageUrl, getWorkerTickets, createWorkerTicket } from '../lib/api';
import { DeleteAccountModal } from '../components/DeleteAccountModal';
import { useResponsive } from '../lib/useResponsive';

interface ProfileScreenProps {
  onNavigateTo: (screen: string) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ onNavigateTo }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker, bookings, logout, refreshWorker, preferences } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      bookings: state.bookings,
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
  const menuItems: Array<{ id: string; label: string; sub: string; icon: React.ReactNode; iconBg: string; screen?: string; action?: () => void }> = [
    { id: 'applicationStatus', label: 'Application Status',  sub: worker?.isVerified ? 'All sections verified' : 'Track your KYC, bank & vehicle review', icon: <ShieldIcon color="#16A34A" size={19} />, iconBg: '#ECFDF5', screen: 'ApplicationStatus' },
    { id: 'history',      label: t('menu_service_history'),  sub: t('menu_service_history_sub'),                    icon: <FileTextIcon color="#2E63E7" size={19} />,      iconBg: '#EEF3FE', screen: 'JobHistory' },
    { id: 'editProfile',  label: t('menu_edit_profile'),      sub: t('menu_edit_profile_sub'),                       icon: <UserIcon color="#7C3AED" size={19} />,          iconBg: '#F3EEFF', screen: 'EditProfile' },
    { id: 'kyc',          label: t('menu_kyc'),               sub: worker?.isVerified ? t('menu_kyc_verified') : (worker?.kyc?.status === 'Rejected' ? t('menu_kyc_rejected') : t('menu_kyc_pending')), icon: <FileTextIcon color="#16A34A" size={19} />, iconBg: '#ECFDF5', screen: 'Kyc' },
    { id: 'bank',         label: t('menu_bank'),              sub: !worker?.bankInfo ? t('menu_bank_sub') : worker.bankInfo.status === 'Verified' ? t('menu_bank_verified') : worker.bankInfo.status === 'Rejected' ? t('menu_bank_rejected') : t('menu_bank_pending'), icon: <BuildingIcon color={COLORS.primary} size={19} />, iconBg: '#DCE5F4', screen: 'BankInfo' },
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

  // Ratings calculation
  const ratedBookings = bookings.filter(b => b.status === 'Completed' && b.rating);
  const totalRatings = ratedBookings.length || 1;
  const ratingBreakdown = [5, 4, 3, 2, 1].map(stars => {
    const count = ratedBookings.filter(b => b.rating === stars).length;
    return { stars, pct: Math.round((count / totalRatings) * 100) };
  });

  // Performance calculations
  const totalBookings = bookings.length;
  const completed = bookings.filter(b => b.status === 'Completed').length;
  const completionRate = totalBookings > 0 ? Math.round((completed / totalBookings) * 100) : 100;
  
  const positiveRatings = ratedBookings.filter(b => b.rating && b.rating >= 4).length;
  const csat = ratedBookings.length > 0 ? Math.round((positiveRatings / ratedBookings.length) * 100) : 100;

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
          <View style={styles.profileHeroCard}>
            {/* Dark banner at top */}
            <View style={styles.profileBanner}>
              <View style={styles.profileBannerDeco1} />
              <View style={styles.profileBannerDeco2} />
            </View>

            {/* Avatar overlapping the banner */}
            <TouchableOpacity 
              onPress={() => onNavigateTo('EditProfile')}
              style={styles.avatarWrapper}
              activeOpacity={0.85}
            >
              <View style={styles.avatarCircle}>
                {worker?.avatar && worker.avatar.length > 5 ? (
                  <Image source={{ uri: resolveImageUrl(worker.avatar) }} style={styles.avatarImage} />
                ) : (
                  <UserIcon color={COLORS.textMuted} size={40} />
                )}
              </View>
              {/* Camera badge */}
              <View style={styles.cameraBadge}>
                <CameraIcon color="#fff" size={11} />
              </View>
              {/* Verified tick — was shown unconditionally regardless of
                  actual KYC status, so an unverified worker still saw
                  themselves marked as verified. */}
              {worker?.isVerified && (
                <View style={styles.verifiedTick}>
                  <CheckIcon color="#fff" size={11} />
                </View>
              )}
            </TouchableOpacity>

            {/* Name + tag + phone */}
            <View style={styles.profileInfoBox}>
              <Text style={styles.profileName}>{worker?.name || t('profile_worker_name_fallback')}</Text>
              {worker?.isVerified && (
                <View style={styles.verifiedBadgeRow}>
                  <View style={styles.verifiedDot} />
                  <Text style={styles.profileTag}>{t('profile_verified_tag')}</Text>
                </View>
              )}
              <Text style={styles.profileMeta}>{worker?.phone || t('profile_phone_fallback')}</Text>
              {worker?.address ? (
                <View style={styles.addressRow}>
                  <MapPinIcon color={COLORS.textMuted} size={11} />
                  <Text style={[styles.profileMeta, { marginLeft: 4, fontStyle: 'italic' }]} numberOfLines={2}>
                    {worker.address}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Stats Row */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statVal}>{worker?.experienceYears || 0}</Text>
                <Text style={styles.statUnit}>{t('profile_years_unit')}</Text>
                <Text style={styles.statLabel}>{t('profile_experience')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                  <StarIcon color="#EAB308" size={14} />
                  <Text style={[styles.statVal, { color: '#D97706', marginLeft: 3 }]}>{workerRating.toFixed(1)}</Text>
                </View>
                <Text style={styles.statLabel}>{t('profile_rating')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={[styles.statVal, { color: COLORS.success }]}>{completedCount}</Text>
                <Text style={styles.statLabel}>{t('profile_jobs_done')}</Text>
              </View>
            </View>
          </View>

          {/* ── Navigation Menu List ── */}
          <View style={styles.menuCard}>
            {menuItems.map((item, idx) => (
              <TouchableOpacity 
                key={idx} 
                style={[styles.menuItem, idx < menuItems.length - 1 ? styles.menuDivider : null]}
                onPress={() => item.action ? item.action() : (item.screen ? onNavigateTo(item.screen) : null)}
                activeOpacity={0.7}
              >
                <View style={styles.menuItemLeft}>
                  <View style={[styles.menuIconBox, { backgroundColor: item.iconBg }]}>
                    {item.icon}
                  </View>
                  <View style={styles.menuDetails}>
                    <Text style={styles.menuLabel}>{item.label}</Text>
                    <Text style={styles.menuSubLabel} numberOfLines={1}>{item.sub}</Text>
                  </View>
                </View>
                <View style={styles.menuChevronBox}>
                  <ChevronRightIcon color={COLORS.textMuted} size={16} />
                </View>
              </TouchableOpacity>
            ))}
          </View>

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
          
          {/* Avg Rating Card */}
          <View style={styles.ratingOverviewCard}>
            <View style={styles.ratingLeft}>
              <Text style={styles.ratingHuge}>{workerRating}</Text>
              <View style={styles.starsRow}>
                {[...Array(5)].map((_, i) => (
                  <StarIcon key={i} color={i < Math.floor(workerRating) ? COLORS.warning : COLORS.borderLight} size={18} />
                ))}
              </View>
              <Text style={styles.ratingTotalText}>{t('profile_based_on')} {completedCount} {t('profile_jobs_suffix')}</Text>
            </View>

            <View style={styles.ratingDividerLine} />

            <View style={styles.ratingRight}>
              {ratingBreakdown.map((row) => (
                <View key={row.stars} style={styles.breakdownRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', width: 24 }}>
                    <Text style={styles.breakdownStarText}>{row.stars}</Text>
                    <StarIcon color={COLORS.warning} size={9} strokeWidth={1} />
                  </View>
                  <View style={styles.breakdownTrack}>
                    <View style={[styles.breakdownFill, { width: `${row.pct}%` }]} />
                  </View>
                  <Text style={styles.breakdownPctText}>{row.pct}%</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Customer Reviews list */}
          {bookings.filter(b => b.status === 'Completed' && b.rating).length === 0 && (
            <View style={styles.reviewEmptyState}>
              <Text style={styles.reviewEmptyIcon}>⭐</Text>
              <Text style={styles.reviewEmptyTitle}>{t('reviews_no_reviews_title')}</Text>
              <Text style={styles.reviewEmptySub}>{t('reviews_no_reviews_sub')}</Text>
            </View>
          )}
          {bookings.filter(b => b.status === 'Completed' && b.rating).map(b => {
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
          
          <Text style={styles.screenHeading}>{t('perf_heading')}</Text>
          <Text style={styles.screenSub}>{t('perf_sub')}</Text>

          {/* Job Acceptance Rate and Avg Response Time used to be here too,
              both hardcoded (98% / 2.4m for every worker, always "excellent")
              — the backend has no data to compute either (no tracking of
              jobs offered vs. accepted, or offer-to-response timing), so
              rather than keep showing fabricated numbers as if they were
              real performance data, only the two metrics actually computed
              from real bookings stay. */}
          {[
            { title: t('perf_job_completion_rate'), val: `${completionRate}%`, statusKey: completionRate > 90 ? 'good' : 'fair',           desc: t('perf_job_completion_desc'), color: COLORS.accent,      pct: completionRate },
            { title: t('perf_csat'),                val: `${csat}%`,           statusKey: csat > 90 ? 'outstanding' : 'good',             desc: t('perf_csat_desc'),           color: COLORS.primary,     pct: csat }
          ].map((metric, idx) => (
            <View key={idx} style={styles.perfCard}>
              <View style={styles.perfHeader}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={styles.perfTitle}>{metric.title}</Text>
                  <Text style={styles.perfDesc}>{metric.desc}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.perfVal, { color: metric.color }]}>{metric.val}</Text>
                  <Badge label={t(`perf_status_${metric.statusKey}`)} type={metric.statusKey === 'excellent' || metric.statusKey === 'outstanding' ? 'success' : 'info'} />
                </View>
              </View>
              <View style={styles.perfProgressBarTrack}>
                <View style={[styles.perfProgressBarFill, { width: `${metric.pct}%`, backgroundColor: metric.color }]} />
              </View>
            </View>
          ))}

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

  // ── Hero Profile Card ──
  profileHeroCard: {
    backgroundColor: '#D9FBEA',
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 14,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    alignItems: 'center',
  },
  profileBanner: {
    width: '100%',
    height: 76,
    backgroundColor: COLORS.secondary,
    overflow: 'hidden',
    position: 'relative',
  },
  profileBannerDeco1: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(46,99,231,0.14)',
    top: -60,
    right: -30,
  },
  profileBannerDeco2: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(46,99,231,0.08)',
    top: -20,
    left: 30,
  },
  avatarWrapper: {
    marginTop: -46,
    position: 'relative',
    marginBottom: 10,
  },
  avatarCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  avatarImage: {
    width: 90,
    height: 90,
    borderRadius: 45,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 2,
    right: 0,
    backgroundColor: COLORS.accent,
    borderRadius: 10,
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  verifiedTick: {
    position: 'absolute',
    top: 2,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.success,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  profileInfoBox: {
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  verifiedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    marginBottom: 3,
  },
  verifiedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.success,
    marginRight: 5,
  },
  profileTag: {
    fontSize: 12,
    color: COLORS.success,
    fontWeight: '700',
  },
  profileMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    textAlign: 'center',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },

  // Stats row inside hero card
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    paddingVertical: 14,
    paddingHorizontal: 16,
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#FAFBFF',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  statUnit: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  statLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: COLORS.border,
  },

  // ── Menu card ──
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginBottom: 14,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuDivider: {
    borderBottomWidth: 1,
    borderColor: '#F0F3FA',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuDetails: {
    flex: 1,
  },
  menuLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  menuSubLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  menuChevronBox: {
    marginLeft: 8,
  },

  // ── Log Out button ──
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

  // ── Delete Account link ──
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

  // ── Ratings Tab ──
  ratingOverviewCard: {
    flexDirection: 'row',
    padding: 18,
    borderRadius: 20,
    alignItems: 'center',
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  ratingLeft: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingHuge: {
    fontSize: 42,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  starsRow: {
    flexDirection: 'row',
    marginVertical: 6,
    gap: 2,
  },
  starsRowCompact: {
    flexDirection: 'row',
    gap: 2,
  },
  ratingTotalText: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  ratingDividerLine: {
    width: 1,
    height: '80%',
    backgroundColor: COLORS.border,
    marginHorizontal: 14,
  },
  ratingRight: {
    flex: 1.4,
    gap: 4,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 2,
  },
  breakdownStarText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginRight: 1,
  },
  breakdownTrack: {
    flex: 1,
    height: 7,
    backgroundColor: COLORS.borderLight,
    borderRadius: 4,
    overflow: 'hidden',
    marginHorizontal: 6,
  },
  breakdownFill: {
    height: '100%',
    backgroundColor: COLORS.warning,
    borderRadius: 4,
  },
  breakdownPctText: {
    fontSize: 10,
    color: COLORS.textMuted,
    width: 28,
    textAlign: 'right',
    fontWeight: '600',
  },

  // Review Cards
  reviewEmptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  reviewEmptyIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  reviewEmptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  reviewEmptySub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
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
  reviewDate: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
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

  // ── Performance Tab ──
  perfCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  perfHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  perfTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  perfDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },
  perfVal: {
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 4,
  },
  perfProgressBarTrack: {
    height: 8,
    backgroundColor: COLORS.borderLight,
    borderRadius: 4,
    width: '100%',
    overflow: 'hidden',
  },
  perfProgressBarFill: {
    height: '100%',
    borderRadius: 4,
  },

  // ── My Tickets Modal ──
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

  // ── Ticket Detail Modal ──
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
});
