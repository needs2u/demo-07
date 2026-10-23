import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LucideIcon } from './LucideIcon';
import { MembershipStatus } from '../lib/useMembership';

// The customer's tier, progress to the next one, and the whole tier ladder.
export const MembershipTierCard: React.FC<{ membership: MembershipStatus }> = ({ membership }) => {
  const { tier, nextTier, bookingsToNext, progress, completedBookings, tiers } = membership;
  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <View style={[styles.badge, { backgroundColor: `${tier.color}22` }]}>
          <LucideIcon name="Award" size={22} color={tier.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Your tier</Text>
          <Text style={[styles.tierName, { color: tier.color }]}>{tier.name} Member</Text>
          {tier.benefits ? <Text style={styles.benefits}>{tier.benefits}</Text> : null}
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: nextTier?.color || tier.color }]} />
      </View>
      <Text style={styles.progressText}>
        {nextTier
          ? `${completedBookings} completed booking${completedBookings === 1 ? '' : 's'} · ${bookingsToNext} more to reach ${nextTier.name}`
          : `${completedBookings} completed bookings · You've reached the top tier!`}
      </Text>

      <View style={styles.ladder}>
        {tiers.map((t) => {
          const reached = completedBookings >= t.minBookings;
          const current = t.id === tier.id;
          return (
            <View key={t.id} style={[styles.step, current && { borderColor: t.color, backgroundColor: `${t.color}12` }]}>
              <View style={[styles.stepDot, { backgroundColor: reached ? t.color : '#E5E7EB' }]}>
                {reached ? <LucideIcon name="Check" size={10} color="#FFFFFF" /> : null}
              </View>
              <Text style={[styles.stepName, current && { color: t.color }]} numberOfLines={1}>{t.name}</Text>
              <Text style={styles.stepMin}>{t.minBookings === 0 ? 'Start' : `${t.minBookings}+`}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2, marginBottom: 24 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, fontWeight: '700', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.6 },
  tierName: { fontSize: 20, fontWeight: '800', marginTop: 1 },
  benefits: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: '#F3F4F6', marginTop: 16, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  progressText: { fontSize: 12, color: '#4B5563', fontWeight: '600', marginTop: 8 },
  ladder: { flexDirection: 'row', gap: 6, marginTop: 14 },
  step: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#F3F4F6' },
  stepDot: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  stepName: { fontSize: 11, fontWeight: '800', color: '#374151' },
  stepMin: { fontSize: 10, color: '#9CA3AF', fontWeight: '600', marginTop: 1 },
});

export default MembershipTierCard;
