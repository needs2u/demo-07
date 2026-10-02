import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Dimensions,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { LucideIcon } from '../components/LucideIcon';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import apiClient from '../api/client';
import { RootStackParamList, RootStackScreenProps } from '../navigation/types';
import { useResponsive } from '../lib/useResponsive';
import { useTranslation } from '../constants/translations';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Standard support subcategories for non-service support topics
const SUPPORT_CATEGORY_MAP: Record<string, { title: string; icon: string; subcategories: string[] }> = {
  'cat-payment': {
    title: 'Payment & Wallet',
    icon: 'Wallet',
    subcategories: [
      'Money Deducted but Not Credited',
      'Wallet Balance Issue',
      'Refund Pending',
      'Double Charge / Incorrect Amount',
      'Payment Gateway Error',
      'Other Payment Issue',
    ],
  },
  'cat-account': {
    title: 'Account & Login',
    icon: 'User',
    subcategories: [
      'Change Phone / Email',
      'OTP Not Received',
      'Address & Saved Location Issue',
      'Account Deletion Request',
      'Profile Update Issue',
      'Other Account Issue',
    ],
  },
  'cat-coupons': {
    title: 'Offers & Coupons',
    icon: 'Tag',
    subcategories: [
      'Coupon Code Not Applying',
      'Reward Coins Not Credited',
      'Cashback / Discount Missing',
      'Expired Offer Query',
      'Other Offer Issue',
    ],
  },
  'cat-general': {
    title: 'General & Other',
    icon: 'HelpCircle',
    subcategories: [
      'Partner Behavior / Conduct',
      'Service Delay / Reschedule',
      'App Glitch or Bug',
      'Safety & Trust Concern',
      'General Feedback & Suggestions',
      'Other Enquiry',
    ],
  },
};

const ISSUE_TYPES = [
  'Booking',
  'Payment',
  'Service Quality',
  'Partner',
  'App Issue',
  'Safety',
  'Other',
];

const PRIORITIES: Array<{ label: 'Low' | 'Medium' | 'High' | 'Urgent'; color: string }> = [
  { label: 'Low', color: '#10B981' },
  { label: 'Medium', color: '#F59E0B' },
  { label: 'High', color: '#F97316' },
  { label: 'Urgent', color: '#EF4444' },
];

export default function TicketsScreen() {
  const { isTablet, layout } = useResponsive();
  const navigation = useNavigation<RootStackScreenProps<'Tickets'>['navigation']>();
  const route = useRoute<RouteProp<RootStackParamList, 'Tickets'>>();
  const { t } = useTranslation();

  const { user, categories, subcategories, loadCategories, loadAllSubcategories } = useStore(
    useShallow((state) => ({
      user: state.user,
      categories: state.categories,
      subcategories: state.subcategories,
      loadCategories: state.loadCategories,
      loadAllSubcategories: state.loadAllSubcategories,
    }))
  );

  const initialTab = route.params?.initialView === 'list' ? 'list' : 'form';
  const [activeTab, setActiveTab] = useState<'form' | 'list'>(initialTab);

  // Form State
  const [selectedCatId, setSelectedCatId] = useState<string>('');
  const [selectedSubcategoryName, setSelectedSubcategoryName] = useState<string>('');
  const [issueType, setIssueType] = useState<string>('Booking');
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High' | 'Urgent'>('Medium');
  const [subject, setSubject] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Tickets List State
  const [tickets, setTickets] = useState<any[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<'All' | 'Open' | 'In Progress' | 'Resolved'>('All');
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);

  // Initial load
  useEffect(() => {
    loadCategories();
    loadAllSubcategories();
  }, [loadCategories, loadAllSubcategories]);

  const fetchTickets = useCallback(async () => {
    if (!user) {
      setTicketsLoading(false);
      return;
    }
    try {
      setTicketsLoading(true);
      const res = await apiClient.get(`/tickets/user/${user.id}`);
      setTickets(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to fetch user tickets:', err);
    } finally {
      setTicketsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchTickets();
    setRefreshing(false);
  }, [fetchTickets]);

  // Combined Category List (Service Categories from DB + General Support Categories)
  const combinedCategories = useMemo(() => {
    const list: Array<{ id: string; title: string; icon: string; isService: boolean }> = [];

    // Service categories from backend
    if (Array.isArray(categories)) {
      categories.forEach((cat) => {
        list.push({
          id: cat.id,
          title: cat.title || (cat as any).name || 'Service',
          icon: cat.icon || 'Wrench',
          isService: true,
        });
      });
    }

    // Support categories
    Object.entries(SUPPORT_CATEGORY_MAP).forEach(([id, item]) => {
      list.push({
        id,
        title: item.title,
        icon: item.icon,
        isService: false,
      });
    });

    return list;
  }, [categories]);

  // Default first category selection
  useEffect(() => {
    if (!selectedCatId && combinedCategories.length > 0) {
      setSelectedCatId(combinedCategories[0].id);
    }
  }, [combinedCategories, selectedCatId]);

  // Available Subcategories based on selected Category
  const availableSubcategories = useMemo(() => {
    if (!selectedCatId) return [];

    // If it's a support category
    if (SUPPORT_CATEGORY_MAP[selectedCatId]) {
      return SUPPORT_CATEGORY_MAP[selectedCatId].subcategories.map((name) => ({
        id: name,
        name,
      }));
    }

    // If it's a service category from database
    const matching = (subcategories || []).filter((s) => s.categoryId === selectedCatId);
    if (matching.length > 0) {
      return matching.map((s) => ({
        id: s.id,
        name: s.name,
      }));
    }

    // Fallback common issues if no subcategories exist for this service
    return [
      { id: '1', name: 'Service Scheduling & Delay' },
      { id: '2', name: 'Quality of Work Done' },
      { id: '3', name: 'Pricing & Charges Dispute' },
      { id: '4', name: 'Worker Partner Issue' },
      { id: '5', name: 'General Service Query' },
    ];
  }, [selectedCatId, subcategories]);

  // Auto-select first subcategory when category changes
  useEffect(() => {
    if (availableSubcategories.length > 0) {
      setSelectedSubcategoryName(availableSubcategories[0].name);
    } else {
      setSelectedSubcategoryName('');
    }
  }, [availableSubcategories]);

  // Get active category object
  const currentCategory = useMemo(() => {
    return combinedCategories.find((c) => c.id === selectedCatId);
  }, [combinedCategories, selectedCatId]);

  // Submit Ticket
  const handleSubmitTicket = async () => {
    if (!subject.trim()) {
      Alert.alert('Subject Required', 'Please enter a brief subject for your ticket.');
      return;
    }

    if (!description.trim()) {
      Alert.alert('Description Required', 'Please provide detailed information about your issue.');
      return;
    }

    if (!user) {
      Alert.alert('Login Required', 'You must be logged in to raise a support ticket.');
      return;
    }

    const catName = currentCategory?.title || 'General';
    const subName = selectedSubcategoryName || 'General';

    // Format category & subcategory into description and issueType for bulletproof compatibility
    const formattedDescription = `[Category: ${catName} | Subcategory: ${subName}]\n\n${description.trim()}`;

    try {
      setIsSubmitting(true);
      const res = await apiClient.post('/tickets', {
        userId: user.id,
        subject: subject.trim(),
        description: formattedDescription,
        issueType: `${catName} - ${subName}`.slice(0, 50),
        priority,
      });

      const ticketRef = res.data?.id ? `#${res.data.id.substring(0, 8).toUpperCase()}` : '';

      Alert.alert(
        'Ticket Submitted!',
        `Your support ticket ${ticketRef} has been raised successfully.\n\nOur customer care team has been notified and will resolve your issue shortly.`,
        [
          {
            text: 'View My Tickets',
            onPress: () => {
              setSubject('');
              setDescription('');
              setActiveTab('list');
              fetchTickets();
            },
          },
        ]
      );
    } catch (err: any) {
      console.error('Failed to submit ticket:', err);
      Alert.alert('Submission Failed', err.response?.data?.message || 'Unable to submit ticket. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered tickets
  const filteredTickets = useMemo(() => {
    if (statusFilter === 'All') return tickets;
    return tickets.filter((t) => t.status?.toLowerCase() === statusFilter.toLowerCase());
  }, [tickets, statusFilter]);

  const countForStatus = (status: 'All' | 'Open' | 'In Progress' | 'Resolved') => {
    if (status === 'All') return tickets.length;
    return tickets.filter((t) => t.status?.toLowerCase() === status.toLowerCase()).length;
  };

  // Helper to parse Category and Subcategory out of description
  const parseTicketMeta = (desc: string, issueTypeVal: string) => {
    const match = desc?.match(/\[Category:\s*([^|]+)\s*\|\s*Subcategory:\s*([^\]]+)\]/i);
    if (match) {
      return {
        category: match[1]?.trim(),
        subcategory: match[2]?.trim(),
        cleanDescription: desc.replace(/\[Category:[^\]]+\]\s*/i, '').trim(),
      };
    }
    return {
      category: issueTypeVal || 'General',
      subcategory: null,
      cleanDescription: desc || '',
    };
  };

  const getStatusBadgeStyles = (status: string) => {
    const s = status?.toLowerCase();
    if (s === 'resolved' || s === 'closed') {
      return { bg: '#DCFCE7', text: '#15803D', border: '#86EFAC' };
    }
    if (s === 'in progress' || s === 'active') {
      return { bg: '#EFF6FF', text: '#1D4ED8', border: '#93C5FD' };
    }
    return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
  };

  const getPriorityColor = (p: string) => {
    const found = PRIORITIES.find((item) => item.label.toLowerCase() === p?.toLowerCase());
    return found ? found.color : '#F59E0B';
  };

  const maxContentWidth = isTablet ? layout.maxContentWidth : SCREEN_WIDTH - 32;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Screen Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <LucideIcon name="ArrowLeft" size={24} color="#0f172a" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Support Helpdesk</Text>
          <Text style={styles.headerSubtitle}>Raise tickets & track resolution status</Text>
        </View>
      </View>

      {/* Segmented Tab Switcher */}
      <View style={styles.tabBarWrapper}>
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'form' && styles.tabButtonActive]}
            onPress={() => setActiveTab('form')}
            activeOpacity={0.8}
          >
            <LucideIcon
              name="PlusCircle"
              size={17}
              color={activeTab === 'form' ? '#083281' : '#64748b'}
            />
            <Text
              style={[styles.tabButtonText, activeTab === 'form' && styles.tabButtonTextActive]}
            >
              Raise New Ticket
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'list' && styles.tabButtonActive]}
            onPress={() => setActiveTab('list')}
            activeOpacity={0.8}
          >
            <LucideIcon
              name="Ticket"
              size={17}
              color={activeTab === 'list' ? '#083281' : '#64748b'}
            />
            <Text
              style={[styles.tabButtonText, activeTab === 'list' && styles.tabButtonTextActive]}
            >
              My Tickets ({tickets.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isTablet ? { width: maxContentWidth, alignSelf: 'center' } : undefined,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          activeTab === 'list' ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#083281']}
              tintColor="#083281"
            />
          ) : undefined
        }
      >
        {activeTab === 'form' ? (
          /* ==================================================== */
          /* RAISE TICKET FORM TAB                                */
          /* ==================================================== */
          <View style={styles.formContainer}>
            {/* Banner card */}
            <View style={styles.introCard}>
              <View style={styles.introIconCircle}>
                <LucideIcon name="Ticket" size={22} color="#083281" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.introCardTitle}>How can we help you today?</Text>
                <Text style={styles.introCardSubtitle}>
                  Select the category, subcategory and provide details. We respond quickly!
                </Text>
              </View>
            </View>

            {/* STEP 1: SELECT CATEGORY */}
            <View style={styles.fieldSection}>
              <View style={styles.fieldLabelRow}>
                <Text style={styles.stepBadge}>1</Text>
                <Text style={styles.fieldLabel}>Select Category</Text>
                <Text style={styles.requiredStar}>*</Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalChipsList}
              >
                {combinedCategories.map((cat) => {
                  const isSelected = selectedCatId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setSelectedCatId(cat.id)}
                      style={[
                        styles.categoryChip,
                        isSelected && styles.categoryChipActive,
                      ]}
                      activeOpacity={0.75}
                    >
                      <View
                        style={[
                          styles.categoryChipIcon,
                          isSelected && styles.categoryChipIconActive,
                        ]}
                      >
                        <LucideIcon
                          name={cat.icon || 'HelpCircle'}
                          size={16}
                          color={isSelected ? '#ffffff' : '#083281'}
                        />
                      </View>
                      <Text
                        style={[
                          styles.categoryChipText,
                          isSelected && styles.categoryChipTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {cat.title}
                      </Text>
                      {isSelected && (
                        <View style={styles.chipCheckBadge}>
                          <LucideIcon name="Check" size={10} color="#ffffff" />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* STEP 2: SELECT SUBCATEGORY */}
            <View style={styles.fieldSection}>
              <View style={styles.fieldLabelRow}>
                <Text style={styles.stepBadge}>2</Text>
                <Text style={styles.fieldLabel}>Select Subcategory / Issue Topic</Text>
                <Text style={styles.requiredStar}>*</Text>
              </View>

              <View style={styles.subcategoryGrid}>
                {availableSubcategories.map((sub) => {
                  const isSelected = selectedSubcategoryName === sub.name;
                  return (
                    <TouchableOpacity
                      key={sub.id}
                      onPress={() => setSelectedSubcategoryName(sub.name)}
                      style={[
                        styles.subcategoryPill,
                        isSelected && styles.subcategoryPillActive,
                      ]}
                      activeOpacity={0.75}
                    >
                      {isSelected && (
                        <LucideIcon name="Check" size={13} color="#065F46" style={{ marginRight: 6 }} />
                      )}
                      <Text
                        style={[
                          styles.subcategoryPillText,
                          isSelected && styles.subcategoryPillTextActive,
                        ]}
                      >
                        {sub.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* STEP 3: PRIORITY LEVEL */}
            <View style={styles.fieldSection}>
              <View style={styles.fieldLabelRow}>
                <Text style={styles.stepBadge}>3</Text>
                <Text style={styles.fieldLabel}>Priority Level</Text>
              </View>

              <View style={styles.priorityRow}>
                {PRIORITIES.map((p) => {
                  const isSelected = priority === p.label;
                  return (
                    <TouchableOpacity
                      key={p.label}
                      onPress={() => setPriority(p.label)}
                      style={[
                        styles.priorityPill,
                        isSelected && { borderColor: p.color, backgroundColor: `${p.color}15` },
                      ]}
                      activeOpacity={0.75}
                    >
                      <View style={[styles.priorityDot, { backgroundColor: p.color }]} />
                      <Text
                        style={[
                          styles.priorityText,
                          isSelected && { color: p.color, fontWeight: '800' },
                        ]}
                      >
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* STEP 4: SUBJECT */}
            <View style={styles.fieldSection}>
              <View style={styles.fieldLabelRow}>
                <Text style={styles.stepBadge}>4</Text>
                <Text style={styles.fieldLabel}>Subject</Text>
                <Text style={styles.requiredStar}>*</Text>
              </View>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g., Worker delayed by 1 hour / Refund not credited"
                  placeholderTextColor="#94a3b8"
                  value={subject}
                  onChangeText={setSubject}
                />
              </View>
            </View>

            {/* STEP 5: DETAILED DESCRIPTION */}
            <View style={styles.fieldSection}>
              <View style={styles.fieldLabelRow}>
                <Text style={styles.stepBadge}>5</Text>
                <Text style={styles.fieldLabel}>Detailed Description</Text>
                <Text style={styles.requiredStar}>*</Text>
              </View>
              <View style={[styles.inputWrapper, styles.textAreaWrapper]}>
                <TextInput
                  style={styles.textArea}
                  placeholder="Please describe what happened in detail, including order/booking date, worker name, or any reference IDs..."
                  placeholderTextColor="#94a3b8"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                />
              </View>
              <Text style={styles.charCountHint}>
                {description.length} characters entered
              </Text>
            </View>

            {/* SUBMIT BUTTON */}
            <TouchableOpacity
              onPress={handleSubmitTicket}
              disabled={isSubmitting || !subject.trim() || !description.trim()}
              style={[
                styles.submitButton,
                (!subject.trim() || !description.trim()) && styles.submitButtonDisabled,
              ]}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <View style={styles.submitButtonContent}>
                  <LucideIcon name="Send" size={18} color="#ffffff" />
                  <Text style={styles.submitButtonText}>Submit Support Ticket</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          /* ==================================================== */
          /* MY TICKETS LIST TAB                                  */
          /* ==================================================== */
          <View style={styles.listContainer}>
            {/* Status Filter Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.statusFilterRow}
            >
              {(['All', 'Open', 'In Progress', 'Resolved'] as const).map((filter) => {
                const isSelected = statusFilter === filter;
                const count = countForStatus(filter);
                return (
                  <TouchableOpacity
                    key={filter}
                    onPress={() => setStatusFilter(filter)}
                    style={[
                      styles.filterChip,
                      isSelected && styles.filterChipActive,
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        isSelected && styles.filterChipTextActive,
                      ]}
                    >
                      {filter} ({count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Content State */}
            {ticketsLoading && !refreshing ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#083281" />
                <Text style={styles.loadingText}>Loading support tickets...</Text>
              </View>
            ) : filteredTickets.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconBg}>
                  <LucideIcon name="Inbox" size={44} color="#083281" />
                </View>
                <Text style={styles.emptyTitle}>
                  {statusFilter === 'All'
                    ? 'No Support Tickets Found'
                    : `No ${statusFilter} Tickets`}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {statusFilter === 'All'
                    ? 'You have not raised any support requests yet. If you ever experience any issues with a booking, payment, or worker, feel free to raise a ticket!'
                    : `You currently do not have any tickets in "${statusFilter}" state.`}
                </Text>
                {statusFilter === 'All' && (
                  <TouchableOpacity
                    onPress={() => setActiveTab('form')}
                    style={styles.emptyActionButton}
                    activeOpacity={0.85}
                  >
                    <LucideIcon name="PlusCircle" size={17} color="#ffffff" />
                    <Text style={styles.emptyActionText}>Raise a Ticket Now</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View style={styles.ticketsList}>
                {filteredTickets.map((ticket) => {
                  const statusStyle = getStatusBadgeStyles(ticket.status);
                  const meta = parseTicketMeta(ticket.description, ticket.issueType);
                  const wasUpdated =
                    ticket.updatedAt && ticket.updatedAt !== ticket.createdAt;

                  return (
                    <TouchableOpacity
                      key={ticket.id}
                      onPress={() => setSelectedTicket(ticket)}
                      style={styles.ticketCard}
                      activeOpacity={0.85}
                    >
                      {/* Top Row: ID + Status Badge */}
                      <View style={styles.ticketCardHeader}>
                        <View style={styles.ticketIdBadge}>
                          <Text style={styles.ticketIdText}>
                            #{ticket.id?.substring(0, 8).toUpperCase()}
                          </Text>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <View
                            style={[
                              styles.priorityBadge,
                              { borderColor: `${getPriorityColor(ticket.priority)}40` },
                            ]}
                          >
                            <View
                              style={[
                                styles.priorityDotSmall,
                                { backgroundColor: getPriorityColor(ticket.priority) },
                              ]}
                            />
                            <Text style={styles.priorityBadgeText}>
                              {ticket.priority || 'Medium'}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.statusBadge,
                              {
                                backgroundColor: statusStyle.bg,
                                borderColor: statusStyle.border,
                              },
                            ]}
                          >
                            <Text style={[styles.statusBadgeText, { color: statusStyle.text }]}>
                              {ticket.status}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Subject */}
                      <Text style={styles.ticketSubject} numberOfLines={1}>
                        {ticket.subject}
                      </Text>

                      {/* Category & Subcategory Tags */}
                      <View style={styles.ticketMetaRow}>
                        {meta.category && (
                          <View style={styles.metaTag}>
                            <LucideIcon name="Tag" size={10} color="#083281" />
                            <Text style={styles.metaTagText} numberOfLines={1}>
                              {meta.category}
                            </Text>
                          </View>
                        )}
                        {meta.subcategory && (
                          <View style={[styles.metaTag, styles.metaTagSub]}>
                            <Text style={styles.metaTagSubText} numberOfLines={1}>
                              {meta.subcategory}
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Description Preview */}
                      <Text style={styles.ticketDescriptionSnippet} numberOfLines={2}>
                        {meta.cleanDescription}
                      </Text>

                      {/* Footer Row: Timestamps */}
                      <View style={styles.ticketCardFooter}>
                        <Text style={styles.ticketDateText}>
                          Raised: {new Date(ticket.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                          <Text style={styles.viewDetailsText}>View Details</Text>
                          <LucideIcon name="ChevronRight" size={14} color="#083281" />
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Ticket Details Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={!!selectedTicket}
        onRequestClose={() => setSelectedTicket(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, isTablet ? { maxWidth: 540 } : undefined]}>
            {selectedTicket && (() => {
              const statusStyle = getStatusBadgeStyles(selectedTicket.status);
              const meta = parseTicketMeta(
                selectedTicket.description,
                selectedTicket.issueType
              );

              return (
                <ScrollView showsVerticalScrollIndicator={false}>
                  {/* Header */}
                  <View style={styles.modalHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalIdText}>
                        TICKET #{selectedTicket.id?.substring(0, 8).toUpperCase()}
                      </Text>
                      <Text style={styles.modalSubjectText}>
                        {selectedTicket.subject}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setSelectedTicket(null)}
                      style={styles.modalCloseButton}
                    >
                      <LucideIcon name="X" size={18} color="#64748b" />
                    </TouchableOpacity>
                  </View>

                  {/* Status & Priority Row */}
                  <View style={styles.modalStatusRow}>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: statusStyle.bg,
                          borderColor: statusStyle.border,
                          paddingHorizontal: 12,
                          paddingVertical: 5,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: statusStyle.text, fontSize: 12 },
                        ]}
                      >
                        {selectedTicket.status}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.priorityBadge,
                        {
                          borderColor: `${getPriorityColor(selectedTicket.priority)}40`,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.priorityDotSmall,
                          { backgroundColor: getPriorityColor(selectedTicket.priority) },
                        ]}
                      />
                      <Text style={styles.priorityBadgeText}>
                        {selectedTicket.priority || 'Medium'} Priority
                      </Text>
                    </View>
                  </View>

                  {/* Category & Subcategory Box */}
                  <View style={styles.metaBox}>
                    <View style={styles.metaBoxItem}>
                      <Text style={styles.metaBoxLabel}>Category</Text>
                      <Text style={styles.metaBoxValue}>{meta.category}</Text>
                    </View>
                    {meta.subcategory && (
                      <View style={[styles.metaBoxItem, { borderLeftWidth: 1, borderLeftColor: '#E2E8F0', paddingLeft: 12 }]}>
                        <Text style={styles.metaBoxLabel}>Subcategory</Text>
                        <Text style={styles.metaBoxValue}>{meta.subcategory}</Text>
                      </View>
                    )}
                  </View>

                  {/* Description Box */}
                  <Text style={styles.modalSectionHeading}>Description</Text>
                  <View style={styles.modalDescriptionBox}>
                    <Text style={styles.modalDescriptionText}>
                      {meta.cleanDescription}
                    </Text>
                  </View>

                  {/* Dates Box */}
                  <View style={styles.modalDatesRow}>
                    <View>
                      <Text style={styles.modalDateLabel}>Created At</Text>
                      <Text style={styles.modalDateValue}>
                        {new Date(selectedTicket.createdAt).toLocaleString('en-IN')}
                      </Text>
                    </View>
                    {selectedTicket.updatedAt &&
                      selectedTicket.updatedAt !== selectedTicket.createdAt && (
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={styles.modalDateLabel}>Last Updated</Text>
                          <Text style={styles.modalDateValue}>
                            {new Date(selectedTicket.updatedAt).toLocaleString('en-IN')}
                          </Text>
                        </View>
                      )}
                  </View>

                  {/* Help Status Notice */}
                  {selectedTicket.status !== 'Resolved' && (
                    <View style={styles.supportNoticeBox}>
                      <LucideIcon name="Clock" size={16} color="#083281" />
                      <Text style={styles.supportNoticeText}>
                        Our customer support team is actively reviewing your ticket. We will contact you or update this status soon.
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    onPress={() => setSelectedTicket(null)}
                    style={styles.modalDoneButton}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.modalDoneButtonText}>Close</Text>
                  </TouchableOpacity>
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  headerTitleContainer: {
    flex: 1,
    marginLeft: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748b',
    marginTop: 1,
  },
  tabBarWrapper: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 11,
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
  },
  tabButtonTextActive: {
    color: '#083281',
    fontWeight: '800',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  formContainer: {
    gap: 16,
  },
  introCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  introIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 1,
  },
  introCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#083281',
  },
  introCardSubtitle: {
    fontSize: 11.5,
    color: '#3b82f6',
    marginTop: 2,
    lineHeight: 16,
  },
  fieldSection: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  stepBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#083281',
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 20,
    marginRight: 8,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  requiredStar: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '800',
    marginLeft: 3,
  },
  horizontalChipsList: {
    paddingVertical: 2,
    gap: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  categoryChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#083281',
  },
  categoryChipIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E0E7FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  categoryChipIconActive: {
    backgroundColor: '#083281',
  },
  categoryChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  categoryChipTextActive: {
    color: '#083281',
    fontWeight: '800',
  },
  chipCheckBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#083281',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  subcategoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subcategoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  subcategoryPillActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#059669',
  },
  subcategoryPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  subcategoryPillTextActive: {
    color: '#065F46',
    fontWeight: '800',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  priorityPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  priorityDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 5,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  inputWrapper: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
  },
  textInput: {
    height: 48,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0f172a',
  },
  textAreaWrapper: {
    paddingVertical: 10,
  },
  textArea: {
    height: 110,
    fontSize: 13.5,
    fontWeight: '500',
    color: '#0f172a',
    lineHeight: 20,
  },
  charCountHint: {
    fontSize: 11,
    color: '#94a3b8',
    textAlign: 'right',
    marginTop: 6,
  },
  submitButton: {
    backgroundColor: '#2CA01C',
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2CA01C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 8,
  },
  submitButtonDisabled: {
    backgroundColor: '#94a3b8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  listContainer: {
    gap: 14,
  },
  statusFilterRow: {
    gap: 8,
    paddingBottom: 4,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#083281',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  filterChipTextActive: {
    color: '#083281',
    fontWeight: '800',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 10,
    fontWeight: '600',
  },
  emptyContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginVertical: 10,
  },
  emptyIconBg: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  emptyActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#083281',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  emptyActionText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  ticketsList: {
    gap: 12,
  },
  ticketCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  ticketCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  ticketIdBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ticketIdText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    fontFamily: 'monospace',
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  priorityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  priorityDotSmall: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginRight: 4,
  },
  priorityBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  ticketSubject: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  ticketMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  metaTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  metaTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#083281',
  },
  metaTagSub: {
    backgroundColor: '#ECFDF5',
  },
  metaTagSubText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  ticketDescriptionSnippet: {
    fontSize: 12.5,
    color: '#64748b',
    lineHeight: 18,
    marginBottom: 12,
  },
  ticketCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  ticketDateText: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },
  viewDetailsText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#083281',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  modalIdText: {
    fontSize: 11,
    fontFamily: 'monospace',
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.5,
  },
  modalSubjectText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 3,
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  modalStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  metaBox: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  metaBoxItem: {
    flex: 1,
  },
  metaBoxLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
  },
  metaBoxValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  modalSectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  modalDescriptionBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  modalDescriptionText: {
    fontSize: 13.5,
    color: '#334155',
    lineHeight: 21,
  },
  modalDatesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginBottom: 14,
  },
  modalDateLabel: {
    fontSize: 10.5,
    color: '#94a3b8',
    fontWeight: '600',
  },
  modalDateValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginTop: 2,
  },
  supportNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  supportNoticeText: {
    fontSize: 12,
    color: '#1D4ED8',
    lineHeight: 17,
    flex: 1,
    fontWeight: '600',
  },
  modalDoneButton: {
    backgroundColor: '#083281',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDoneButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
});
