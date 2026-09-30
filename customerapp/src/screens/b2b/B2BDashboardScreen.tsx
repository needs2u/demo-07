import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { colors, globalStyles } from './b2bStyles';
import apiClient from '../../api/client';
import { useBottomTabBarClearance } from '../../lib/tabBarShared';
import { useResponsive } from '../../lib/useResponsive';

export default function B2BDashboardScreen({ navigation }: any) {
  // This screen is a Tab.Screen, so the redesigned flush bottom bar sits
  // over its content — the ScrollView had no contentContainerStyle at all.
  const tabBarClearance = useBottomTabBarClearance();
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const [stats, setStats] = useState({ totalViews: 0, newLeads: 0, ownerName: 'Loading...', recentLeads: [] as any[] });
  const [loading, setLoading] = useState(true);
  // A failed fetch previously left ownerName stuck at its initial
  // "Loading..." value forever, with nothing else on screen indicating the
  // load had actually failed.
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    fetchStats();
    // Every other B2B screen (My Businesses, My Quotes) already refetches
    // on focus — this one only fetched once on mount, so Profile Views/New
    // Leads went stale after visiting those screens (e.g. replying to a
    // quote) and coming back here.
    const unsubscribe = navigation.addListener('focus', fetchStats);
    return unsubscribe;
  }, [navigation]);

  const fetchStats = async () => {
    try {
      const res = await apiClient.get('/b2b/dashboard-stats');
      setStats(res.data);
      setLoadError(false);
    } catch (error) {
      console.error('Error fetching dashboard stats', error);
      setStats((prev) => ({ ...prev, ownerName: 'Owner Panel' }));
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };
  return (
    <SafeAreaView style={globalStyles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: tabBarClearance }}>
        <View style={[styles.header, centerOnTablet]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <LucideIcon name="ArrowLeft" size={24} color={colors.textMain} />
            </TouchableOpacity>
            <View>
              <Text style={globalStyles.heading1}>Owner Panel</Text>
              <Text style={globalStyles.textMuted}>{stats.ownerName}</Text>
            </View>
          </View>
        </View>

        {loadError && (
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 15, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' }}
            onPress={fetchStats}
          >
            <LucideIcon name="AlertTriangle" size={18} color={colors.danger} />
            <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600', flex: 1 }}>Couldn't load your dashboard. Tap to retry.</Text>
          </TouchableOpacity>
        )}

        <View style={[styles.statsContainer, centerOnTablet]}>
          <View style={styles.statCard}>
            <View style={[styles.iconWrapper, { backgroundColor: colors.primaryLight }]}>
              <LucideIcon name="Users" size={24} color={colors.primary} />
            </View>
            <Text style={styles.statValue}>
              {loading ? <ActivityIndicator size="small" color={colors.primary} /> : stats.totalViews}
            </Text>
            <Text style={styles.statLabel}>Profile Views</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={[styles.iconWrapper, { backgroundColor: 'rgba(16, 185, 129, 0.1)' }]}>
              <LucideIcon name="MessageSquare" size={24} color={colors.success} />
            </View>
            <Text style={styles.statValue}>
              {loading ? <ActivityIndicator size="small" color={colors.success} /> : stats.newLeads}
            </Text>
            <Text style={styles.statLabel}>New Leads</Text>
          </View>
        </View>

        <View style={[styles.section, centerOnTablet]}>
          <Text style={[globalStyles.heading2, { marginBottom: 20 }]}>B2B Management</Text>
          
          <TouchableOpacity 
            style={styles.manageCard}
            onPress={() => navigation.navigate('MyB2BBusinesses')}
          >
            <View style={[styles.iconWrapper, { backgroundColor: 'rgba(37, 99, 235, 0.1)' }]}>
              <LucideIcon name="Briefcase" size={24} color="#083281" />
            </View>
            <View style={{ flex: 1, marginLeft: 15 }}>
              <Text style={styles.manageTitle}>My Businesses</Text>
              <Text style={styles.manageDesc}>Edit and manage your active business listings</Text>
            </View>
            <LucideIcon name="ChevronRight" size={20} color={colors.textLight} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.manageCard}
            onPress={() => navigation.navigate('MyB2BQuotes')}
          >
            <View style={[styles.iconWrapper, { backgroundColor: 'rgba(16, 185, 129, 0.1)' }]}>
              <LucideIcon name="MessageSquare" size={24} color="#2CA01C" />
            </View>
            <View style={{ flex: 1, marginLeft: 15 }}>
              <Text style={styles.manageTitle}>Quotes & Leads</Text>
              <Text style={styles.manageDesc}>View and respond to incoming customer inquiries</Text>
            </View>
            <LucideIcon name="ChevronRight" size={20} color={colors.textLight} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.manageCard}
            onPress={() => navigation.navigate('MyB2BChats')}
          >
            <View style={[styles.iconWrapper, { backgroundColor: 'rgba(37, 99, 235, 0.1)' }]}>
              <LucideIcon name="MessageCircle" size={24} color="#083281" />
            </View>
            <View style={{ flex: 1, marginLeft: 15 }}>
              <Text style={styles.manageTitle}>Chats</Text>
              <Text style={styles.manageDesc}>Reply to customers messaging your business directly</Text>
            </View>
            <LucideIcon name="ChevronRight" size={20} color={colors.textLight} />
          </TouchableOpacity>
        </View>

        {/* Was fetched by dashboard-stats and discarded — never rendered
            anywhere on this screen. */}
        {stats.recentLeads.length > 0 && (
          <View style={[styles.section, centerOnTablet]}>
            <Text style={[globalStyles.heading2, { marginBottom: 20 }]}>Recent Leads</Text>
            {stats.recentLeads.map((lead: any) => (
              <TouchableOpacity
                key={lead.id}
                style={styles.manageCard}
                onPress={() => navigation.navigate('MyB2BQuotes')}
              >
                <View style={[styles.iconWrapper, { backgroundColor: 'rgba(16, 185, 129, 0.1)' }]}>
                  <LucideIcon name="User" size={24} color={colors.success} />
                </View>
                <View style={{ flex: 1, marginLeft: 15 }}>
                  <Text style={styles.manageTitle}>{lead.name}</Text>
                  <Text style={styles.manageDesc} numberOfLines={1}>{lead.req}</Text>
                  <Text style={[styles.manageDesc, { marginTop: 2, color: colors.textLight }]}>
                    {lead.businessName} · {lead.date}
                  </Text>
                </View>
                <Text style={styles.trendText}>{lead.status}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backBtn: {
    padding: 5,
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 15,
    marginBottom: 30,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  iconWrapper: {
    width: 50,
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.textMain,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 12,
  },
  trendText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start' as const,
  },
  section: {
    paddingHorizontal: 20,
  },
  manageCard: {
    backgroundColor: colors.surface,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  manageTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.textMain,
    marginBottom: 4,
  },
  manageDesc: {
    fontSize: 13,
    color: colors.textMuted,
  },
});
