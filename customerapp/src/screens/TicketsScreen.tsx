import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Modal,
  ScrollView,
  Platform,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LucideIcon } from '../components/LucideIcon';
import { VoiceSearchButton } from '../components/VoiceSearchButton';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import apiClient from '../api/client';
import { useResponsive } from '../lib/useResponsive';
import { useShallow } from 'zustand/react/shallow';
import { useAllSubServiceRows } from '../lib/subServiceCatalog';

type FilterTab = 'all' | 'open' | 'in_progress' | 'resolved';
type ModeTab = 'form' | 'list';

interface TicketItem {
  id: string;
  _id?: string;
  ticketId?: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  subject: string;
  description: string;
  issueType: string;
  category?: string;
  subcategory?: string;
  subService?: string;
  priority?: 'Low' | 'Normal' | 'High' | 'Urgent';
  status?: 'Open' | 'In Progress' | 'Resolved' | 'Closed' | string;
  bookingId?: string;
  adminResponse?: string;
  createdAt?: string;
  updatedAt?: string;
}

const ISSUE_TYPES = [
  'Service Quality',
  'Payment & Billing',
  'Worker Issue',
  'Booking & Schedule',
  'Cancellation & Refund',
  'App & Technical',
  'Other Query',
];

const PRIORITIES: Array<'Normal' | 'High' | 'Urgent'> = ['Normal', 'High', 'Urgent'];

// Tickets raised by the earlier version of this screen carried the category
// inside the description, as "[Category: X | Subcategory: Y]". Read it back
// out so those tickets show the same way as new ones.
const withLegacyCategory = (ticket: TicketItem): TicketItem => {
  if (ticket.category) return ticket;
  const match = /^\s*\[Category:\s*([^|\]]+)\|\s*Subcategory:\s*([^\]]+)\]\s*/i.exec(ticket.description || '');
  if (!match) return ticket;
  return {
    ...ticket,
    category: match[1].trim(),
    subcategory: match[2].trim(),
    description: (ticket.description || '').slice(match[0].length),
  };
};

export const TicketsScreen: React.FC<RootStackScreenProps<'Tickets'>> = ({ route, navigation }) => {
  const { user, categories, subcategories, loadCategories, loadAllSubcategories, bookings, loadBookings } = useStore(
    useShallow((state) => ({
      user: state.user,
      categories: state.categories,
      subcategories: state.subcategories,
      loadCategories: state.loadCategories,
      loadAllSubcategories: state.loadAllSubcategories,
      bookings: state.bookings,
      loadBookings: state.loadBookings,
    }))
  );
  const { rows: subServices } = useAllSubServiceRows();
  const { width } = useResponsive();
  const isDesktop = width >= 860;
  const isTablet = width >= 640 && !isDesktop;

  // View state
  const requestedTab = route.params?.initialTab || route.params?.initialView;
  const initialMode: ModeTab = requestedTab === 'list' ? 'list' : 'form';
  const [activeMode, setActiveMode] = useState<ModeTab>(initialMode);

  // Tickets List State
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<TicketItem | null>(null);

  // Raise Ticket Form State
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(route.params?.categoryId || '');
  const [selectedCategoryName, setSelectedCategoryName] = useState<string>('');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string>(route.params?.subcategoryId || '');
  const [selectedSubcategoryName, setSelectedSubcategoryName] = useState<string>('');
  const [selectedSubServiceId, setSelectedSubServiceId] = useState<string>('');
  const [selectedSubServiceName, setSelectedSubServiceName] = useState<string>('');

  const [issueType, setIssueType] = useState<string>('Service Quality');
  const [priority, setPriority] = useState<'Normal' | 'High' | 'Urgent'>('Normal');
  // Opened from a booking's Help button: that booking is pre-linked.
  const [selectedBookingId, setSelectedBookingId] = useState<string>(route.params?.bookingId || '');
  const [subject, setSubject] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pickers
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [subcategoryModalVisible, setSubcategoryModalVisible] = useState(false);
  const [subServiceModalVisible, setSubServiceModalVisible] = useState(false);
  const [bookingModalVisible, setBookingModalVisible] = useState(false);

  useEffect(() => {
    if (categories.length === 0) loadCategories().catch(() => {});
    if (subcategories.length === 0) loadAllSubcategories().catch(() => {});
    if (bookings.length === 0) loadBookings().catch(() => {});
    fetchTickets();
  }, [user?.id]);

  useEffect(() => {
    if (selectedCategoryId && categories.length > 0) {
      const match = categories.find((c) => c.id === selectedCategoryId);
      if (match) setSelectedCategoryName(match.title || (match as any).name || '');
    }
  }, [selectedCategoryId, categories]);

  useEffect(() => {
    if (selectedSubcategoryId && subcategories.length > 0) {
      const match = subcategories.find((s) => s.id === selectedSubcategoryId);
      if (match) setSelectedSubcategoryName(match.name || '');
    }
  }, [selectedSubcategoryId, subcategories]);

  // Filtered Subcategories based on selected category
  const availableSubcategories = useMemo(() => {
    if (!selectedCategoryId || selectedCategoryId === 'other_general') {
      return subcategories;
    }
    return subcategories.filter(
      (sub) => sub.categoryId === selectedCategoryId || String(sub.categoryId).toLowerCase() === String(selectedCategoryId).toLowerCase()
    );
  }, [selectedCategoryId, subcategories]);

  // Filtered Nested SubServices based on selected subcategory
  const availableSubServices = useMemo(() => {
    if (!selectedSubcategoryId || selectedSubcategoryId === 'general_sub') {
      return [];
    }
    const currentSubcat: any = subcategories.find((s) => s.id === selectedSubcategoryId);
    const inlineList = currentSubcat?.subServices && Array.isArray(currentSubcat.subServices) && currentSubcat.subServices.length > 0
      ? currentSubcat.subServices
      : [];
    
    const storeList = subServices.filter(
      (ss) => !ss.isServiceOption && (ss.subcategoryId === selectedSubcategoryId || String(ss.subcategoryId).toLowerCase() === String(selectedSubcategoryId).toLowerCase())
    );

    // Merge and deduplicate by id/name
    const map = new Map<string, any>();
    [...inlineList, ...storeList].forEach((item: any) => {
      const key = (item.name || item.title || '').trim().toLowerCase();
      if (key && !map.has(key)) {
        map.set(key, item);
      }
    });

    return Array.from(map.values());
  }, [selectedSubcategoryId, subcategories, subServices]);

  const fetchTickets = async () => {
    const uid = user?.id || (user as any)?._id;
    if (!uid) {
      setLoadingTickets(false);
      return;
    }
    try {
      const res = await apiClient.get(`/tickets/user/${uid}`, { timeout: 10000 });
      if (Array.isArray(res.data)) {
        const sorted = [...res.data].sort(
          (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
        setTickets(sorted.map(withLegacyCategory));
      }
    } catch (err) {
      console.warn('Failed to fetch tickets:', err);
    } finally {
      setLoadingTickets(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchTickets();
  };

  const handleSelectCategory = (cat: { id: string; title?: string; name?: string }) => {
    setSelectedCategoryId(cat.id);
    setSelectedCategoryName(cat.title || cat.name || '');
    setSelectedSubcategoryId('');
    setSelectedSubcategoryName('');
    setSelectedSubServiceId('');
    setSelectedSubServiceName('');
    setCategoryModalVisible(false);
  };

  const handleSelectSubcategory = (sub: { id: string; name?: string }) => {
    setSelectedSubcategoryId(sub.id);
    setSelectedSubcategoryName(sub.name || '');
    setSelectedSubServiceId('');
    setSelectedSubServiceName('');
    setSubcategoryModalVisible(false);
  };

  const handleSelectSubService = (ss: { id: string; name?: string; title?: string }) => {
    setSelectedSubServiceId(ss.id);
    setSelectedSubServiceName(ss.name || ss.title || '');
    setSubServiceModalVisible(false);
  };

  const handleSelectBooking = (bk: { id: string }) => {
    setSelectedBookingId(bk.id);
    setBookingModalVisible(false);
  };

  const handleRaiseTicket = async () => {
    if (!selectedCategoryName && !selectedCategoryId) {
      Alert.alert('Required Field', 'Please select a Service Category.');
      return;
    }
    if (!selectedSubcategoryName && !selectedSubcategoryId) {
      Alert.alert('Required Field', 'Please select a Service Subcategory.');
      return;
    }
    if (!subject.trim()) {
      Alert.alert('Required Field', 'Please enter a Subject.');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Required Field', 'Please describe your issue in detail.');
      return;
    }

    const uid = user?.id || (user as any)?._id;
    if (!uid) {
      Alert.alert('Login Required', 'Please sign in to raise a support ticket.', [
        { text: 'Sign In', onPress: () => navigation.navigate('Login' as any) },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        userId: uid,
        userName: user?.name || 'Customer',
        userEmail: user?.email || '',
        userPhone: user?.phone || '',
        subject: subject.trim(),
        description: description.trim(),
        issueType: issueType,
        category: selectedCategoryName || selectedCategoryId || 'General Support',
        subcategory: selectedSubcategoryName || selectedSubcategoryId || 'General',
        subService: selectedSubServiceName || selectedSubServiceId || undefined,
        priority: priority,
        bookingId: selectedBookingId || undefined,
      };

      const res = await apiClient.post('/tickets', payload);
      const ticketId = String(res.data?.id || res.data?._id || '').substring(0, 8).toUpperCase();

      Alert.alert(
        'Ticket Submitted',
        `Your request has been logged (#${ticketId || 'TCK-NEW'}). Our team will get back to you shortly.`,
        [
          {
            text: 'View My Tickets',
            onPress: () => {
              setSubject('');
              setDescription('');
              setSelectedBookingId('');
              setSelectedSubServiceId('');
              setSelectedSubServiceName('');
              setActiveMode('list');
              fetchTickets();
            },
          },
        ]
      );
      fetchTickets();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to submit ticket. Please try again.';
      Alert.alert('Submission Error', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getFilteredTickets = () => {
    return tickets.filter((ticket) => {
      const status = (ticket.status || 'Open').toLowerCase();
      let matchStatus = true;
      if (statusFilter === 'open') matchStatus = status === 'open' || status === 'pending';
      if (statusFilter === 'in_progress') matchStatus = status === 'in progress' || status === 'inprogress' || status === 'assigned';
      if (statusFilter === 'resolved') matchStatus = status === 'resolved' || status === 'closed';

      if (!matchStatus) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const idMatch = (ticket.id || ticket._id || '').toLowerCase().includes(q);
        const subjMatch = (ticket.subject || '').toLowerCase().includes(q);
        const catMatch = (ticket.category || '').toLowerCase().includes(q);
        const subMatch = (ticket.subcategory || '').toLowerCase().includes(q);
        const ssMatch = (ticket.subService || '').toLowerCase().includes(q);
        return idMatch || subjMatch || catMatch || subMatch || ssMatch;
      }
      return true;
    });
  };

  const filteredTickets = getFilteredTickets();

  const getStatusBadge = (status: string) => {
    const s = (status || 'Open').toLowerCase();
    if (s === 'resolved' || s === 'closed') {
      return { bg: '#F0FDF4', border: '#DCFCE7', text: '#16A34A', label: 'Resolved' };
    }
    if (s === 'in progress' || s === 'inprogress' || s === 'assigned') {
      return { bg: '#FFFBEB', border: '#FEF3C7', text: '#D97706', label: 'In Progress' };
    }
    return { bg: '#EFF6FF', border: '#DBEAFE', text: '#2563EB', label: 'Open' };
  };

  const counts = {
    all: tickets.length,
    open: tickets.filter((t) => ['open', 'pending'].includes((t.status || 'Open').toLowerCase())).length,
    in_progress: tickets.filter((t) => ['in progress', 'inprogress', 'assigned'].includes((t.status || '').toLowerCase())).length,
    resolved: tickets.filter((t) => ['resolved', 'closed'].includes((t.status || '').toLowerCase())).length,
  };

  const handleBack = () => {
    if (navigation.canGoBack && navigation.canGoBack()) {
      navigation.goBack();
    } else {
      try {
        navigation.navigate('Main', { screen: 'ProfileTab' } as any);
      } catch {
        navigation.navigate('ProfileTab' as any);
      }
    }
  };

  const containerMaxWidth = isDesktop ? 820 : isTablet ? 680 : undefined;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* Clean Modern Header */}
      <View style={styles.header}>
        <View style={[styles.headerInner, containerMaxWidth ? { maxWidth: containerMaxWidth } : undefined]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <TouchableOpacity
              onPress={handleBack}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: '#1D4ED8',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 12,
                cursor: (Platform.OS === 'web' ? 'pointer' : undefined) as any,
                shadowColor: '#1D4ED8',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.2,
                shadowRadius: 4,
                elevation: 2,
              }}
              activeOpacity={0.7}
            >
              <LucideIcon name="ArrowLeft" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <View>
              <Text style={styles.headerTitle}>Support & Tickets</Text>
              <Text style={styles.headerSubtitle}>Raise new issues or track resolution status</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => (navigation as any).navigate('LiveChat')}
            style={styles.liveChatBtn}
            activeOpacity={0.8}
          >
            <Text style={styles.liveChatBtnText}>Live Chat</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Clean Segmented Tab Switcher */}
      <View style={styles.tabBarWrapper}>
        <View style={[styles.tabBarContainer, containerMaxWidth ? { maxWidth: containerMaxWidth } : undefined]}>
          <TouchableOpacity
            style={[styles.tabSegment, activeMode === 'form' && styles.tabSegmentActive]}
            onPress={() => setActiveMode('form')}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabSegmentText, activeMode === 'form' && styles.tabSegmentTextActive]}>
              Raise Ticket
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabSegment, activeMode === 'list' && styles.tabSegmentActive]}
            onPress={() => {
              setActiveMode('list');
              fetchTickets();
            }}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabSegmentText, activeMode === 'list' && styles.tabSegmentTextActive]}>
              My Tickets {counts.all > 0 ? `(${counts.all})` : ''}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {activeMode === 'form' ? (
          /* =======================================================
             CLEAN RAISE TICKET FORM (WITH NESTED SUBSERVICES)
             ======================================================= */
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.formContainer,
              containerMaxWidth ? { maxWidth: containerMaxWidth, alignSelf: 'center', width: '100%' } : undefined,
            ]}
          >
            <View style={styles.formCard}>
              {/* 1. Category Selector */}
              <View style={styles.formField}>
                <Text style={styles.label}>
                  Service Category <Text style={styles.req}>*</Text>
                </Text>
                <TouchableOpacity
                  style={styles.selectInput}
                  activeOpacity={0.7}
                  onPress={() => setCategoryModalVisible(true)}
                >
                  <Text
                    style={[
                      styles.selectValue,
                      !selectedCategoryName && styles.placeholderText,
                    ]}
                    numberOfLines={1}
                  >
                    {selectedCategoryName || 'Select category'}
                  </Text>
                  <LucideIcon name="ChevronDown" size={16} color="#64748B" />
                </TouchableOpacity>
              </View>

              {/* 2. Subcategory Selector */}
              <View style={styles.formField}>
                <Text style={styles.label}>
                  Service Subcategory <Text style={styles.req}>*</Text>
                </Text>
                <TouchableOpacity
                  style={[styles.selectInput, !selectedCategoryId && styles.selectDisabled]}
                  activeOpacity={selectedCategoryId ? 0.7 : 1}
                  onPress={() => {
                    if (!selectedCategoryId) {
                      Alert.alert('Category Required', 'Please select a Service Category first.');
                      return;
                    }
                    setSubcategoryModalVisible(true);
                  }}
                >
                  <Text
                    style={[
                      styles.selectValue,
                      !selectedSubcategoryName && styles.placeholderText,
                    ]}
                    numberOfLines={1}
                  >
                    {selectedSubcategoryName || (selectedCategoryId ? 'Select subcategory' : 'Select category first')}
                  </Text>
                  <LucideIcon name="ChevronDown" size={16} color="#64748B" />
                </TouchableOpacity>
              </View>

              {/* 3. Nested Specific Sub-Service Selector (When subcategory has nested options) */}
              {availableSubServices.length > 0 && (
                <View style={styles.formField}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={styles.label}>Specific Sub-Service (Nested)</Text>
                    {selectedSubServiceName ? (
                      <TouchableOpacity onPress={() => { setSelectedSubServiceId(''); setSelectedSubServiceName(''); }}>
                        <Text style={styles.clearBtnText}>Clear</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    style={styles.selectInput}
                    activeOpacity={0.7}
                    onPress={() => setSubServiceModalVisible(true)}
                  >
                    <Text
                      style={[
                        styles.selectValue,
                        !selectedSubServiceName && styles.placeholderText,
                      ]}
                      numberOfLines={1}
                    >
                      {selectedSubServiceName || 'Select specific sub-service option (e.g. Installation, Repair)'}
                    </Text>
                    <LucideIcon name="ChevronDown" size={16} color="#64748B" />
                  </TouchableOpacity>
                </View>
              )}

              {/* 4. Issue Type Pills */}
              <View style={styles.formField}>
                <Text style={styles.label}>
                  Issue Type <Text style={styles.req}>*</Text>
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillRow}>
                  {ISSUE_TYPES.map((type) => {
                    const isSelected = issueType === type;
                    return (
                      <TouchableOpacity
                        key={type}
                        onPress={() => setIssueType(type)}
                        style={[
                          styles.issuePill,
                          isSelected && styles.issuePillActive,
                        ]}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.issuePillText,
                            isSelected && styles.issuePillTextActive,
                          ]}
                        >
                          {type}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* 5. Priority Selector */}
              <View style={styles.formField}>
                <Text style={styles.label}>Priority Level</Text>
                <View style={styles.priorityRow}>
                  {PRIORITIES.map((p) => {
                    const isSelected = priority === p;
                    return (
                      <TouchableOpacity
                        key={p}
                        onPress={() => setPriority(p)}
                        style={[
                          styles.prioritySegment,
                          isSelected && styles.prioritySegmentActive,
                        ]}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.priorityText,
                            isSelected && styles.priorityTextActive,
                          ]}
                        >
                          {p}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 6. Related Booking (Optional) */}
              {bookings.length > 0 && (
                <View style={styles.formField}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={styles.label}>Related Booking</Text>
                    {selectedBookingId ? (
                      <TouchableOpacity onPress={() => setSelectedBookingId('')}>
                        <Text style={styles.clearBtnText}>Clear</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    style={styles.selectInput}
                    activeOpacity={0.7}
                    onPress={() => setBookingModalVisible(true)}
                  >
                    <Text
                      style={[
                        styles.selectValue,
                        !selectedBookingId && styles.placeholderText,
                      ]}
                      numberOfLines={1}
                    >
                      {selectedBookingId
                        ? `Booking #${String(selectedBookingId).substring(0, 8).toUpperCase()}`
                        : 'Link to a recent booking'}
                    </Text>
                    <LucideIcon name="ChevronDown" size={16} color="#64748B" />
                  </TouchableOpacity>
                </View>
              )}

              {/* 7. Subject Input */}
              <View style={styles.formField}>
                <Text style={styles.label}>
                  Subject / Title <Text style={styles.req}>*</Text>
                </Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g., Water leakage issue after AC repair"
                  placeholderTextColor="#94A3B8"
                  value={subject}
                  onChangeText={setSubject}
                  maxLength={120}
                />
              </View>

              {/* 8. Description Input */}
              <View style={styles.formField}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={styles.label}>
                    Description <Text style={styles.req}>*</Text>
                  </Text>
                  <Text style={styles.charCount}>{description.length} / 1000</Text>
                </View>
                <TextInput
                  style={[styles.textInput, styles.textArea]}
                  placeholder="Please provide details about what went wrong so we can resolve this promptly..."
                  placeholderTextColor="#94A3B8"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                  maxLength={1000}
                />
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={[
                  styles.submitBtn,
                  (!subject.trim() || !description.trim() || isSubmitting) && styles.submitBtnDisabled,
                ]}
                activeOpacity={0.85}
                onPress={handleRaiseTicket}
                disabled={!subject.trim() || !description.trim() || isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Submit Ticket</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        ) : (
          /* =======================================================
             CLEAN MY TICKETS LIST
             ======================================================= */
          <View style={[styles.listContainer, containerMaxWidth ? { maxWidth: containerMaxWidth, alignSelf: 'center', width: '100%' } : undefined]}>
            {/* Filter Chips & Search */}
            <View style={styles.filterSection}>
              <View style={styles.searchBox}>
                <LucideIcon name="Search" size={15} color="#94A3B8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search by ticket ID, category or title..."
                  placeholderTextColor="#94A3B8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 2 }}>
                    <LucideIcon name="X" size={14} color="#94A3B8" />
                  </TouchableOpacity>
                )}
                <VoiceSearchButton onResult={setSearchQuery} size={15} color="#083281" style={{ marginLeft: 4 }} />
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statusScroll}>
                {(
                  [
                    { id: 'all', label: 'All', count: counts.all },
                    { id: 'open', label: 'Open', count: counts.open },
                    { id: 'in_progress', label: 'In Progress', count: counts.in_progress },
                    { id: 'resolved', label: 'Resolved', count: counts.resolved },
                  ] as const
                ).map((tab) => {
                  const isSelected = statusFilter === tab.id;
                  return (
                    <TouchableOpacity
                      key={tab.id}
                      style={[styles.statusTab, isSelected && styles.statusTabActive]}
                      onPress={() => setStatusFilter(tab.id)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.statusTabText, isSelected && styles.statusTabTextActive]}>
                        {tab.label} ({tab.count})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {loadingTickets && !refreshing ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="small" color="#0F172A" />
                <Text style={styles.loadingNote}>Loading tickets...</Text>
              </View>
            ) : (
              <FlatList
                data={filteredTickets}
                keyExtractor={(item, index) => item.id || item._id || `tk-${index}`}
                contentContainerStyle={[
                  styles.listContent,
                  filteredTickets.length === 0 && { flex: 1, justifyContent: 'center' },
                ]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0F172A']} />
                }
                ListEmptyComponent={
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyTitle}>
                      {searchQuery ? 'No matching tickets' : 'No support tickets found'}
                    </Text>
                    <Text style={styles.emptyDesc}>
                      {searchQuery
                        ? 'Try searching with another keyword.'
                        : 'Have any questions or service issues? Raise a ticket and we will help.'}
                    </Text>
                    <TouchableOpacity
                      style={styles.emptyBtn}
                      onPress={() => {
                        setSearchQuery('');
                        setActiveMode('form');
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.emptyBtnText}>Raise a Ticket</Text>
                    </TouchableOpacity>
                  </View>
                }
                renderItem={({ item }) => {
                  const badge = getStatusBadge(item.status || 'Open');
                  const ticketId = (item.id || item._id || item.ticketId || 'TICKET').substring(0, 8).toUpperCase();
                  const dateStr = item.createdAt
                    ? new Date(item.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : 'Recent';

                  // Format hierarchy: Category > Subcategory > SubService
                  const hierarchyParts = [item.category, item.subcategory, item.subService].filter(Boolean);

                  return (
                    <TouchableOpacity
                      style={styles.ticketCard}
                      activeOpacity={0.75}
                      onPress={() => setSelectedTicket(item)}
                    >
                      {/* Top Row: Ticket ID & Status Badge */}
                      <View style={styles.ticketCardHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexWrap: 'wrap' }}>
                          <Text style={styles.ticketIdText}>#{ticketId}</Text>
                          {hierarchyParts.length > 0 ? (
                            <Text style={styles.ticketCategoryText} numberOfLines={1}>
                              • {hierarchyParts.join(' / ')}
                            </Text>
                          ) : null}
                        </View>

                        <View style={[styles.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                          <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                            {badge.label}
                          </Text>
                        </View>
                      </View>

                      {/* Subject */}
                      <Text style={styles.ticketSubject} numberOfLines={2}>
                        {item.subject}
                      </Text>

                      {/* Description */}
                      <Text style={styles.ticketDesc} numberOfLines={2}>
                        {item.description}
                      </Text>

                      {/* Support Reply Note */}
                      {item.adminResponse ? (
                        <View style={styles.replyBox}>
                          <Text style={styles.replyTitle}>Support Update:</Text>
                          <Text style={styles.replyContent} numberOfLines={2}>
                            {item.adminResponse}
                          </Text>
                        </View>
                      ) : null}

                      {/* Footer */}
                      <View style={styles.ticketFooter}>
                        <Text style={styles.footerIssueType}>{item.issueType || 'General Issue'}</Text>
                        <Text style={styles.footerDate}>{dateStr}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        )}
      </KeyboardAvoidingView>

      {/* =======================================================
          CLEAN CATEGORY PICKER MODAL
          ======================================================= */}
      <Modal
        animationType="fade"
        transparent
        visible={categoryModalVisible}
        onRequestClose={() => setCategoryModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Category</Text>
              <TouchableOpacity onPress={() => setCategoryModalVisible(false)} style={styles.modalClose}>
                <LucideIcon name="X" size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {categories.map((cat) => {
                const isSelected = selectedCategoryId === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[styles.modalRow, isSelected && styles.modalRowActive]}
                    onPress={() => handleSelectCategory(cat)}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalRowText, isSelected && styles.modalRowTextActive]}>
                        {cat.title || (cat as any).name}
                      </Text>
                      {(cat as any).subtitle ? (
                        <Text style={styles.modalRowSub} numberOfLines={1}>{(cat as any).subtitle}</Text>
                      ) : null}
                    </View>
                    {isSelected && <LucideIcon name="Check" size={16} color="#0F172A" />}
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[styles.modalRow, selectedCategoryId === 'other_general' && styles.modalRowActive]}
                onPress={() => handleSelectCategory({ id: 'other_general', title: 'Other / General Query' })}
                activeOpacity={0.7}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalRowText, selectedCategoryId === 'other_general' && styles.modalRowTextActive]}>
                    Other / General Query
                  </Text>
                  <Text style={styles.modalRowSub}>General account or payment queries</Text>
                </View>
                {selectedCategoryId === 'other_general' && <LucideIcon name="Check" size={16} color="#0F172A" />}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* =======================================================
          CLEAN SUBCATEGORY PICKER MODAL
          ======================================================= */}
      <Modal
        animationType="fade"
        transparent
        visible={subcategoryModalVisible}
        onRequestClose={() => setSubcategoryModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Subcategory</Text>
              <TouchableOpacity onPress={() => setSubcategoryModalVisible(false)} style={styles.modalClose}>
                <LucideIcon name="X" size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {availableSubcategories.map((sub) => {
                const isSelected = selectedSubcategoryId === sub.id;
                return (
                  <TouchableOpacity
                    key={sub.id}
                    style={[styles.modalRow, isSelected && styles.modalRowActive]}
                    onPress={() => handleSelectSubcategory(sub)}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalRowText, isSelected && styles.modalRowTextActive]}>
                        {sub.name}
                      </Text>
                      {(sub as any).description ? (
                        <Text style={styles.modalRowSub} numberOfLines={1}>{(sub as any).description}</Text>
                      ) : null}
                    </View>
                    {isSelected && <LucideIcon name="Check" size={16} color="#0F172A" />}
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[styles.modalRow, selectedSubcategoryId === 'general_sub' && styles.modalRowActive]}
                onPress={() => handleSelectSubcategory({ id: 'general_sub', name: 'General / Other Service' })}
                activeOpacity={0.7}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalRowText, selectedSubcategoryId === 'general_sub' && styles.modalRowTextActive]}>
                    General / Other Service
                  </Text>
                </View>
                {selectedSubcategoryId === 'general_sub' && <LucideIcon name="Check" size={16} color="#0F172A" />}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* =======================================================
          CLEAN NESTED SUB-SERVICE PICKER MODAL
          ======================================================= */}
      <Modal
        animationType="fade"
        transparent
        visible={subServiceModalVisible}
        onRequestClose={() => setSubServiceModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Specific Sub-Service</Text>
              <TouchableOpacity onPress={() => setSubServiceModalVisible(false)} style={styles.modalClose}>
                <LucideIcon name="X" size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {availableSubServices.map((ss: any) => {
                const ssName = ss.name || ss.title || '';
                const isSelected = selectedSubServiceName === ssName || selectedSubServiceId === ss.id;
                return (
                  <TouchableOpacity
                    key={ss.id || ssName}
                    style={[styles.modalRow, isSelected && styles.modalRowActive]}
                    onPress={() => handleSelectSubService(ss)}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalRowText, isSelected && styles.modalRowTextActive]}>
                        {ssName}
                      </Text>
                      {ss.description ? (
                        <Text style={styles.modalRowSub} numberOfLines={1}>{ss.description}</Text>
                      ) : null}
                    </View>
                    {isSelected && <LucideIcon name="Check" size={16} color="#0F172A" />}
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[styles.modalRow, !selectedSubServiceName && styles.modalRowActive]}
                onPress={() => {
                  setSelectedSubServiceId('');
                  setSelectedSubServiceName('');
                  setSubServiceModalVisible(false);
                }}
                activeOpacity={0.7}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalRowText, !selectedSubServiceName && styles.modalRowTextActive]}>
                    All / General in {selectedSubcategoryName || 'Subcategory'}
                  </Text>
                </View>
                {!selectedSubServiceName && <LucideIcon name="Check" size={16} color="#0F172A" />}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* =======================================================
          CLEAN BOOKING PICKER MODAL
          ======================================================= */}
      <Modal
        animationType="fade"
        transparent
        visible={bookingModalVisible}
        onRequestClose={() => setBookingModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Link Booking</Text>
              <TouchableOpacity onPress={() => setBookingModalVisible(false)} style={styles.modalClose}>
                <LucideIcon name="X" size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {bookings.map((bk: any) => {
                const bkId = bk.id || bk._id;
                const isSelected = selectedBookingId === bkId;
                const shortId = String(bkId).substring(0, 8).toUpperCase();
                return (
                  <TouchableOpacity
                    key={bkId}
                    style={[styles.modalRow, isSelected && styles.modalRowActive]}
                    onPress={() => handleSelectBooking(bk)}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalRowText, isSelected && styles.modalRowTextActive]}>
                        #{shortId} • {bk.serviceName || 'Service'}
                      </Text>
                      <Text style={styles.modalRowSub}>
                        {bk.date || 'Recent'} • ₹{bk.amount || 0}
                      </Text>
                    </View>
                    {isSelected && <LucideIcon name="Check" size={16} color="#0F172A" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* =======================================================
          CLEAN TICKET DETAILS MODAL
          ======================================================= */}
      <Modal
        animationType="fade"
        transparent
        visible={!!selectedTicket}
        onRequestClose={() => setSelectedTicket(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { maxWidth: 480 }]}>
            {selectedTicket && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <Text style={styles.detailTicketId}>
                      #{String(selectedTicket.id || selectedTicket._id || '').substring(0, 8).toUpperCase()}
                    </Text>
                    <Text style={styles.detailSubject}>{selectedTicket.subject}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedTicket(null)} style={styles.modalClose}>
                    <LucideIcon name="X" size={18} color="#64748B" />
                  </TouchableOpacity>
                </View>

                {/* Status & Meta Info */}
                <View style={styles.detailMetaRow}>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusBadge(selectedTicket.status || '').bg, borderColor: getStatusBadge(selectedTicket.status || '').border }]}>
                    <Text style={[styles.statusBadgeText, { color: getStatusBadge(selectedTicket.status || '').text }]}>
                      {getStatusBadge(selectedTicket.status || '').label}
                    </Text>
                  </View>
                  <Text style={styles.detailMetaText}>Priority: {selectedTicket.priority || 'Normal'}</Text>
                  <Text style={styles.detailMetaText}>Type: {selectedTicket.issueType || 'General'}</Text>
                </View>

                {/* Service Hierarchy */}
                {(selectedTicket.category || selectedTicket.subcategory || selectedTicket.subService) ? (
                  <Text style={styles.detailCategoryText}>
                    Service: {[selectedTicket.category, selectedTicket.subcategory, selectedTicket.subService].filter(Boolean).join(' > ')}
                  </Text>
                ) : null}

                {/* Description */}
                <Text style={styles.detailLabel}>Description</Text>
                <View style={styles.detailDescBox}>
                  <Text style={styles.detailDescText}>{selectedTicket.description}</Text>
                </View>

                {/* Resolution note */}
                {selectedTicket.adminResponse ? (
                  <View style={{ marginTop: 12 }}>
                    <Text style={styles.detailLabel}>Support Resolution</Text>
                    <View style={styles.adminReplyCard}>
                      <Text style={styles.adminReplyText}>{selectedTicket.adminResponse}</Text>
                    </View>
                  </View>
                ) : null}

                <View style={styles.detailDateRow}>
                  <Text style={styles.detailDateText}>
                    Logged on {selectedTicket.createdAt ? new Date(selectedTicket.createdAt).toLocaleDateString() : 'Recent'}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.detailDoneBtn}
                  onPress={() => setSelectedTicket(null)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.detailDoneBtnText}>Done</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },

  /* Header */
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    marginRight: 12,
    padding: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  liveChatBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  liveChatBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },

  /* Tabs Switcher */
  tabBarWrapper: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  tabBarContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    width: '100%',
    alignSelf: 'center',
  },
  tabSegment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  tabSegmentActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabSegmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabSegmentTextActive: {
    color: '#0F172A',
    fontWeight: '700',
  },

  /* Form Container */
  formContainer: {
    padding: 16,
    paddingBottom: 48,
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
  },
  formField: {
    marginBottom: 16,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  req: {
    color: '#EF4444',
  },
  clearBtnText: {
    fontSize: 11,
    color: '#EF4444',
    fontWeight: '600',
  },
  charCount: {
    fontSize: 11,
    color: '#94A3B8',
  },

  /* Select dropdown */
  selectInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  selectDisabled: {
    backgroundColor: '#F8FAFC',
    opacity: 0.7,
  },
  selectValue: {
    fontSize: 13.5,
    color: '#0F172A',
    fontWeight: '500',
    flex: 1,
    marginRight: 8,
  },
  placeholderText: {
    color: '#94A3B8',
  },

  /* Issue Pills */
  pillRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  issuePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    marginRight: 8,
  },
  issuePillActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  issuePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  issuePillTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },

  /* Priority */
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  prioritySegment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  prioritySegmentActive: {
    borderColor: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  priorityText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  priorityTextActive: {
    color: '#0F172A',
    fontWeight: '700',
  },

  /* Text inputs */
  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  textArea: {
    minHeight: 90,
    lineHeight: 20,
  },

  /* Submit Button */
  submitBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  submitBtnDisabled: {
    backgroundColor: '#CBD5E1',
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Tickets List View */
  listContainer: {
    flex: 1,
  },
  filterSection: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#0F172A',
    padding: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  statusScroll: {
    flexDirection: 'row',
  },
  statusTab: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    marginRight: 6,
  },
  statusTabActive: {
    backgroundColor: '#0F172A',
  },
  statusTabText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  statusTabTextActive: {
    color: '#FFFFFF',
  },

  listContent: {
    padding: 16,
    paddingBottom: 48,
  },
  ticketCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ticketCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  ticketIdText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: 0.3,
  },
  ticketCategoryText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  ticketSubject: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  ticketDesc: {
    fontSize: 12.5,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 8,
  },
  replyBox: {
    backgroundColor: '#F0FDF4',
    borderLeftWidth: 2.5,
    borderLeftColor: '#16A34A',
    padding: 8,
    borderRadius: 4,
    marginBottom: 8,
  },
  replyTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#16A34A',
    marginBottom: 2,
  },
  replyContent: {
    fontSize: 11.5,
    color: '#166534',
    lineHeight: 16,
  },
  ticketFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  footerIssueType: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
  footerDate: {
    fontSize: 11,
    color: '#94A3B8',
  },

  /* Empty & Loading */
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  loadingNote: {
    marginTop: 10,
    fontSize: 12.5,
    color: '#64748B',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
    maxWidth: 280,
  },
  emptyBtn: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    width: '100%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalClose: {
    padding: 4,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 2,
  },
  modalRowActive: {
    backgroundColor: '#F8FAFC',
  },
  modalRowText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  modalRowTextActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  modalRowSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },

  /* Details Modal */
  detailTicketId: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
  },
  detailSubject: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },
  detailMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
    flexWrap: 'wrap',
  },
  detailMetaText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  detailCategoryText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
    marginBottom: 10,
  },
  detailLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  detailDescBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  detailDescText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },
  adminReplyCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  adminReplyText: {
    fontSize: 12.5,
    color: '#166534',
    lineHeight: 17,
  },
  detailDateRow: {
    marginVertical: 8,
  },
  detailDateText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  detailDoneBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  detailDoneBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default TicketsScreen;
