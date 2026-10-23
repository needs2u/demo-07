import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { LucideIcon } from '../components/LucideIcon';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import apiClient from '../api/client';
import { RootStackScreenProps } from '../navigation/types';
import { useResponsive } from '../lib/useResponsive';
import { BackButton } from '../components/BackButton';
import { MembershipTierCard } from '../components/MembershipTierCard';
import { useMembership } from '../lib/useMembership';

export default function RewardsScreen() {
  const { isTablet, layout } = useResponsive();
  const navigation = useNavigation<RootStackScreenProps<'Rewards'>['navigation']>();
  const { user } = useStore(
    useShallow((state) => ({ user: state.user }))
  );
  const [milestones, setMilestones] = useState<any[]>([]);
  const [userMilestones, setUserMilestones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      if (!user) return;
      const [milestonesRes, userMilestonesRes] = await Promise.all([
        apiClient.get('/milestones/active'),
        apiClient.get(`/milestones/user/${user.id}`)
      ]);
      setMilestones(milestonesRes.data);
      setUserMilestones(userMilestonesRes.data);
    } catch (e) {
      console.error('Error fetching milestones', e);
    } finally {
      setLoading(false);
    }
  };

  const isAchieved = (milestoneId: string) => {
    return userMilestones.some(um => um.milestoneId === milestoneId);
  };

  const { membership } = useMembership();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>My Rewards</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={[styles.content, isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined]}>
        <View style={styles.coinBalanceCard}>
          <View style={styles.coinIconContainer}>
            <LucideIcon name="Coins" size={32} color="#fbbf24" />
          </View>
          <Text style={styles.coinLabel}>Available Coins</Text>
          <Text style={styles.coinAmount}>{user?.rewardCoins || 0}</Text>
          <Text style={styles.coinSubtitle}>You can use these coins to get discounts on your next bookings.</Text>
        </View>

        {membership ? (
          <>
            <Text style={styles.sectionTitle}>Membership Tier</Text>
            <Text style={styles.sectionSubtitle}>Complete more bookings to move up to the next tier.</Text>
            <MembershipTierCard membership={membership} />
          </>
        ) : null}

        <Text style={styles.sectionTitle}>Achievement Milestones</Text>
        <Text style={styles.sectionSubtitle}>Complete these milestones to earn massive coin rewards!</Text>

        {loading ? (
          <ActivityIndicator size="large" color="#3b82f6" style={{ marginTop: 40 }} />
        ) : milestones.length === 0 ? (
          <View style={styles.emptyState}>
            <LucideIcon name="Trophy" size={48} color="#d1d5db" />
            <Text style={styles.emptyTitle}>No Milestones</Text>
            <Text style={styles.emptyText}>Check back later for new milestones!</Text>
          </View>
        ) : (
          <View style={styles.milestonesList}>
            {milestones.map((milestone) => {
              const achieved = isAchieved(milestone.id);
              return (
                <View key={milestone.id} style={[styles.milestoneCard, achieved && styles.milestoneCardAchieved]}>
                  <View style={styles.milestoneIcon}>
                    {achieved ? (
                      <LucideIcon name="CheckCircle" size={24} color="#10b981" />
                    ) : (
                      <LucideIcon name="Lock" size={24} color="#9ca3af" />
                    )}
                  </View>
                  <View style={styles.milestoneInfo}>
                    <Text style={styles.milestoneTitle}>{milestone.title}</Text>
                    <Text style={styles.milestoneDesc}>{milestone.description}</Text>
                    <Text style={styles.milestoneCondition}>
                      Target: {milestone.conditionType === 'BOOKING_COUNT' ? 'Complete' : 'Spend ₹'} {milestone.conditionValue} {milestone.conditionType === 'BOOKING_COUNT' ? 'Bookings' : ''}
                    </Text>
                  </View>
                  <View style={styles.milestoneReward}>
                    <Text style={styles.rewardText}>+{milestone.rewardCoins}</Text>
                    <LucideIcon name="Coins" size={14} color="#fbbf24" />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  backButton: { padding: 8 },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#1f2937' },
  content: { flex: 1, padding: 16 },
  coinBalanceCard: { backgroundColor: '#fff', borderRadius: 16, padding: 24, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2, marginBottom: 32 },
  coinIconContainer: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#fef3c7', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  coinLabel: { fontSize: 14, color: '#6b7280', marginBottom: 4 },
  coinAmount: { fontSize: 40, fontWeight: 'bold', color: '#1f2937', marginBottom: 8 },
  coinSubtitle: { fontSize: 13, color: '#9ca3af', textAlign: 'center', paddingHorizontal: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1f2937', marginBottom: 4 },
  sectionSubtitle: { fontSize: 14, color: '#6b7280', marginBottom: 16 },
  emptyState: { alignItems: 'center', padding: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: '#4b5563', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#9ca3af', marginTop: 4 },
  milestonesList: { gap: 12, paddingBottom: 40 },
  milestoneCard: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 },
  milestoneCardAchieved: { borderColor: '#10b981', borderWidth: 1, backgroundColor: '#f0fdf4' },
  milestoneIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f3f4f6', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  milestoneInfo: { flex: 1 },
  milestoneTitle: { fontSize: 16, fontWeight: '600', color: '#1f2937' },
  milestoneDesc: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  milestoneCondition: { fontSize: 12, color: '#3b82f6', marginTop: 6, fontWeight: '500' },
  milestoneReward: { alignItems: 'center', backgroundColor: '#fef3c7', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, flexDirection: 'row', gap: 4 },
  rewardText: { fontSize: 14, fontWeight: '700', color: '#d97706' }
});
