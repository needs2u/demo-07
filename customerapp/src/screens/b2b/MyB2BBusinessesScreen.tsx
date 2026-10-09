import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { useNavigation } from '@react-navigation/native';
import apiClient, { resolveImageUrl } from '../../api/client';
import { useResponsive } from '../../lib/useResponsive';
import { BackButton } from '../../components/BackButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function MyB2BBusinessesScreen() {
  const navigation = useNavigation<any>();
  const { isTablet, layout } = useResponsive();

  const [businesses, setBusinesses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VERIFIED' | 'PENDING'>('ALL');
  const [loadError, setLoadError] = useState(false);

  const fetchMyBusinesses = useCallback(async () => {
    try {
      setLoadError(false);
      const response = await apiClient.get('/b2b/my-businesses');
      setBusinesses(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('Error fetching my businesses', error);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchMyBusinesses();
    });
    return unsubscribe;
  }, [navigation, fetchMyBusinesses]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMyBusinesses();
  }, [fetchMyBusinesses]);

  const totalCount = businesses.length;
  const verifiedCount = businesses.filter((b) => !!b.isVerified).length;
  const pendingCount = businesses.filter((b) => !b.isVerified).length;

  const filteredBusinesses = useMemo(() => {
    return businesses.filter((b) => {
      if (statusFilter === 'VERIFIED') return !!b.isVerified;
      if (statusFilter === 'PENDING') return !b.isVerified;
      return true;
    });
  }, [businesses, statusFilter]);

  const handleDelete = (business: any) => {
    Alert.alert(
      'Delete Listing',
      `Remove "${business.name}"? Buyers will no longer see it, and requests still waiting will be closed. Requests, chats and reviews already made are kept for your records and theirs. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.delete(`/b2b/${business.id}`);
              setBusinesses((prev) => prev.filter((b) => b.id !== business.id));
              Alert.alert('Removed', 'Your business listing has been removed.');
            } catch (err: any) {
              console.error('Failed to delete business', err);
              Alert.alert('Error', err.response?.data?.message || 'Failed to delete listing. Please try again.');
            }
          },
        },
      ]
    );
  };

  const maxContentWidth = isTablet ? layout.maxContentWidth : SCREEN_WIDTH - 32;

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.centerContainer} edges={['top']}>
        <ActivityIndicator size="large" color="#083281" />
        <Text style={styles.loadingText}>Loading your B2B posts...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header (Matching RentalsMyProperties) */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 12 }} />
          <View>
            <Text style={styles.headerTitle}>My B2B Posts</Text>
            <Text style={styles.headerSubtitle}>
              {totalCount} listed {totalCount === 1 ? 'business' : 'businesses'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('EditB2BBusiness', { business: null })}
          style={styles.postNewButton}
          activeOpacity={0.8}
        >
          <LucideIcon name="Plus" size={17} color="#ffffff" />
          <Text style={styles.postNewText}>Post New</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isTablet ? { width: maxContentWidth, alignSelf: 'center' } : undefined,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#083281']}
            tintColor="#083281"
          />
        }
      >
        {/* Load Error Banner */}
        {loadError && (
          <TouchableOpacity
            style={styles.errorBanner}
            onPress={fetchMyBusinesses}
            activeOpacity={0.8}
          >
            <LucideIcon name="AlertTriangle" size={18} color="#dc2626" />
            <Text style={styles.errorBannerText}>
              Couldn't load your businesses. Tap to retry.
            </Text>
          </TouchableOpacity>
        )}

        {/* KPI Strip (Matching RentalsMyProperties) */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <View style={[styles.kpiIconWrapper, { backgroundColor: '#EFF6FF' }]}>
              <LucideIcon name="Briefcase" size={16} color="#083281" />
            </View>
            <Text style={styles.kpiNumber}>{totalCount}</Text>
            <Text style={styles.kpiLabel} numberOfLines={1}>
              Total Listings
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: '#F0FDF4', borderColor: '#DCFCE7' }]}>
            <View style={[styles.kpiIconWrapper, { backgroundColor: '#DCFCE7' }]}>
              <LucideIcon name="CheckCircle" size={16} color="#059669" />
            </View>
            <Text style={[styles.kpiNumber, { color: '#064E3B' }]}>{verifiedCount}</Text>
            <Text style={[styles.kpiLabel, { color: '#047857' }]} numberOfLines={1}>
              Verified Live
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: '#FFFBEB', borderColor: '#FEF3C7' }]}>
            <View style={[styles.kpiIconWrapper, { backgroundColor: '#FEF3C7' }]}>
              <LucideIcon name="Clock" size={16} color="#D97706" />
            </View>
            <Text style={[styles.kpiNumber, { color: '#78350F' }]}>{pendingCount}</Text>
            <Text style={[styles.kpiLabel, { color: '#B45309' }]} numberOfLines={1}>
              In Review
            </Text>
          </View>
        </View>

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            onPress={() => setStatusFilter('ALL')}
            style={[
              styles.filterPill,
              statusFilter === 'ALL' && styles.filterPillActivePrimary,
            ]}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.filterPillText,
                statusFilter === 'ALL' && styles.filterPillTextActive,
              ]}
            >
              All ({totalCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setStatusFilter('VERIFIED')}
            style={[
              styles.filterPill,
              statusFilter === 'VERIFIED' && styles.filterPillActiveGreen,
            ]}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.filterPillText,
                statusFilter === 'VERIFIED' && styles.filterPillTextActive,
              ]}
            >
              Verified ({verifiedCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setStatusFilter('PENDING')}
            style={[
              styles.filterPill,
              statusFilter === 'PENDING' && styles.filterPillActiveAmber,
            ]}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.filterPillText,
                statusFilter === 'PENDING' && styles.filterPillTextActive,
              ]}
            >
              Pending ({pendingCount})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Listings List */}
        {filteredBusinesses.length === 0 ? (
          /* Empty State (Matching RentalsMyProperties) */
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBg}>
              <LucideIcon name="Briefcase" size={38} color="#083281" />
            </View>
            <Text style={styles.emptyTitle}>
              {statusFilter === 'ALL'
                ? 'No B2B Posts Yet'
                : statusFilter === 'VERIFIED'
                ? 'No Verified Businesses'
                : 'No Pending Businesses'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {statusFilter === 'ALL'
                ? 'List your manufacturing, wholesale, or corporate business to connect with thousands of verified business buyers across India.'
                : `You currently have no listings in the "${statusFilter.toLowerCase()}" category.`}
            </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('EditB2BBusiness', { business: null })}
              style={styles.emptyActionButton}
              activeOpacity={0.85}
            >
              <LucideIcon name="Plus" size={18} color="#ffffff" />
              <Text style={styles.emptyActionButtonText}>Post Your Business</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* List Cards */
          <View style={styles.listingsList}>
            {filteredBusinesses.map((item) => {
              const coverImage = resolveImageUrl(item.images?.[0]) || 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=600&auto=format&fit=crop&q=80';
              const isVerified = !!item.isVerified;

              return (
                <View key={item.id} style={styles.businessCard}>
                  {/* Top Image + Badges Overlay */}
                  <View style={styles.cardImageContainer}>
                    <Image
                      source={{ uri: coverImage }}
                      style={styles.cardImage}
                      contentFit="cover"
                      transition={200}
                    />

                    {/* Verification Status Overlay (Top Left) */}
                    <View style={styles.badgeOverlayLeft}>
                      <View
                        style={[
                          styles.statusBadge,
                          isVerified ? styles.statusBadgeVerified : styles.statusBadgePending,
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: isVerified ? '#ffffff' : '#78350F' },
                          ]}
                        />
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: isVerified ? '#ffffff' : '#78350F' },
                          ]}
                        >
                          {isVerified ? 'VERIFIED' : 'PENDING REVIEW'}
                        </Text>
                      </View>

                      {item.category ? (
                        <View style={styles.categoryBadge}>
                          <Text style={styles.categoryBadgeText} numberOfLines={1}>
                            {item.category}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Views Overlay (Bottom Right) */}
                    <View style={styles.viewsBadge}>
                      <LucideIcon name="Eye" size={13} color="#0f172a" />
                      <Text style={styles.viewsBadgeText}>{item.views || 0} views</Text>
                    </View>
                  </View>

                  {/* Business Details Section */}
                  <View style={styles.cardDetails}>
                    <Text style={styles.businessName} numberOfLines={1}>
                      {item.name}
                    </Text>

                    {/* Location */}
                    {item.location ? (
                      <View style={styles.infoRow}>
                        <LucideIcon name="MapPin" size={14} color="#083281" />
                        <Text style={styles.infoText} numberOfLines={1}>
                          {item.location}
                        </Text>
                      </View>
                    ) : null}

                    {/* Contact details */}
                    <View style={styles.contactRow}>
                      {item.phone ? (
                        <View style={styles.contactItem}>
                          <LucideIcon name="Phone" size={12} color="#059669" />
                          <Text style={styles.contactText}>{item.phone}</Text>
                        </View>
                      ) : null}
                      {item.email ? (
                        <View style={styles.contactItem}>
                          <LucideIcon name="Mail" size={12} color="#083281" />
                          <Text style={styles.contactText} numberOfLines={1}>
                            {item.email}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Description preview */}
                    {item.description ? (
                      <Text style={styles.descriptionSnippet} numberOfLines={2}>
                        {item.description}
                      </Text>
                    ) : null}

                    {/* Bottom Action Bar */}
                    <View style={styles.cardActionsRow}>
                      <TouchableOpacity
                        style={styles.editButton}
                        onPress={() =>
                          navigation.navigate('EditB2BBusiness', { business: item })
                        }
                        activeOpacity={0.8}
                      >
                        <LucideIcon name="Edit" size={14} color="#083281" />
                        <Text style={styles.editButtonText}>Edit Details</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.leadsButton}
                        onPress={() => navigation.navigate('MyB2BQuotes', { mode: 'owner', businessId: item.id, title: `Requests · ${item.name}` })}
                        activeOpacity={0.8}
                      >
                        <LucideIcon name="MessageSquare" size={14} color="#ffffff" />
                        <Text style={styles.leadsButtonText}>View Leads</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={() => handleDelete(item)}
                        activeOpacity={0.8}
                      >
                        <LucideIcon name="Trash2" size={16} color="#DC2626" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  header: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 1,
  },
  postNewButton: {
    backgroundColor: '#083281',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
    gap: 4,
  },
  postNewText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 16,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  errorBannerText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  kpiIconWrapper: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  kpiNumber: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
    marginBottom: 2,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActivePrimary: {
    backgroundColor: '#083281',
    borderColor: '#083281',
  },
  filterPillActiveGreen: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  filterPillActiveAmber: {
    backgroundColor: '#D97706',
    borderColor: '#D97706',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  filterPillTextActive: {
    color: '#ffffff',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginTop: 10,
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
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 10,
    marginBottom: 20,
  },
  emptyActionButton: {
    backgroundColor: '#083281',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 8,
  },
  emptyActionButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  listingsList: {
    gap: 16,
  },
  businessCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardImageContainer: {
    position: 'relative',
    height: 160,
    width: '100%',
    backgroundColor: '#F1F5F9',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  badgeOverlayLeft: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 5,
  },
  statusBadgeVerified: {
    backgroundColor: '#059669',
  },
  statusBadgePending: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  categoryBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  categoryBadgeText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '700',
  },
  viewsBadge: {
    position: 'absolute',
    bottom: 10,
    right: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  viewsBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
  },
  cardDetails: {
    padding: 16,
  },
  businessName: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
    flex: 1,
  },
  contactRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 8,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  contactText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  descriptionSnippet: {
    fontSize: 12.5,
    color: '#64748b',
    lineHeight: 18,
    marginBottom: 14,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  editButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 9,
    borderRadius: 12,
    gap: 6,
  },
  editButtonText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#083281',
  },
  leadsButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#083281',
    paddingVertical: 9,
    borderRadius: 12,
    gap: 6,
  },
  leadsButtonText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  deleteButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
