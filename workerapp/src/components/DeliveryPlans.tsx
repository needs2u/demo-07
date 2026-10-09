import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { getDeliveryPlans, purchaseDeliveryPlan, DeliveryPlan, DeliveryPlanStatus } from '../lib/api';

// Recharge plans for Delivery & Logistics partners, on the wallet screen.
// Admin creates the plans (Settings > Delivery Plans). One is bought from
// the wallet balance; while it runs, every delivery job is paid out in full
// with 0 commission. Shows nothing when admin has no plan on sale and the
// partner has none running.

const formatDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';

const lengthOf = (days: number) => (days === 1 ? '1 day' : `${days} days`);

export const DeliveryPlans: React.FC<{
  workerId: string | undefined;
  walletBalance: number | null;
  // Bumped by the screen when it refreshes, so the plans reload with it.
  refreshKey?: number;
  onPurchased: (walletBalance: number) => void;
  onAddMoney: () => void;
}> = ({ workerId, walletBalance, refreshKey, onPurchased, onAddMoney }) => {
  const [plans, setPlans] = useState<DeliveryPlan[]>([]);
  const [current, setCurrent] = useState<DeliveryPlanStatus | null>(null);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workerId) return;
    try {
      const data = await getDeliveryPlans(workerId);
      setPlans(data.plans);
      setCurrent(data.current);
    } catch {
      // An older server has no plans: the section just stays hidden.
    }
  }, [workerId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const buy = async (plan: DeliveryPlan) => {
    if (!workerId || buyingId) return;
    setBuyingId(plan.id);
    try {
      const result = await purchaseDeliveryPlan(workerId, plan.id);
      setCurrent(result.current);
      onPurchased(result.walletBalance);
      Alert.alert('Plan Activated', `${plan.name} is active until ${formatDate(result.current.expiresAt)}. Delivery jobs you complete until then have 0 commission.`);
    } catch (e: any) {
      Alert.alert('Could Not Buy Plan', e?.response?.data?.message || 'Please try again.');
    } finally {
      setBuyingId(null);
    }
  };

  const confirmBuy = (plan: DeliveryPlan) => {
    const balance = walletBalance ?? 0;
    if (balance < plan.price) {
      Alert.alert(
        'Add Money First',
        `This plan costs ₹${plan.price.toFixed(2)}. Your wallet has ₹${balance.toFixed(2)}, so add ₹${(plan.price - balance).toFixed(2)} or more and then buy it.`,
        [{ text: 'Not now', style: 'cancel' }, { text: 'Add Money', onPress: onAddMoney }]
      );
      return;
    }
    Alert.alert(
      `Buy ${plan.name}?`,
      `₹${plan.price.toFixed(2)} will be taken from your wallet. For ${lengthOf(plan.days)} you get unlimited delivery leads with 0 commission.${current?.active ? '\n\nIt starts when your current plan ends.' : ''}`,
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Buy', onPress: () => buy(plan) }]
    );
  };

  if (plans.length === 0 && !current?.active) return null;

  return (
    <View style={{ backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 16, marginBottom: 16 }}>
      <Text style={{ color: '#0f172a', fontWeight: '800', fontSize: 15 }}>Delivery & Logistics Plans</Text>
      <Text style={{ color: '#64748b', fontSize: 12, marginTop: 3, lineHeight: 17 }}>
        Recharge with a plan for unlimited delivery leads and 0 commission on every delivery job.
      </Text>

      {current?.active ? (
        <View style={{ backgroundColor: '#eaf5e8', borderColor: '#2CA01C', borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 12 }}>
          <Text style={{ color: '#166534', fontWeight: '800', fontSize: 13 }}>{current.name || 'Plan'} is active · 0 commission</Text>
          <Text style={{ color: '#15803d', fontSize: 11.5, fontWeight: '600', marginTop: 3 }}>Valid until {formatDate(current.expiresAt)}</Text>
        </View>
      ) : (
        <View style={{ backgroundColor: '#f8fafc', borderRadius: 12, padding: 12, marginTop: 12 }}>
          <Text style={{ color: '#475569', fontSize: 11.5, fontWeight: '600' }}>No plan running. Normal commission applies to your delivery jobs.</Text>
        </View>
      )}

      {plans.map((plan) => (
        <View
          key={plan.id}
          style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 12, marginTop: 10 }}
        >
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={{ color: '#0f172a', fontWeight: '800', fontSize: 13.5 }}>{plan.name}</Text>
            <Text style={{ color: '#64748b', fontSize: 11.5, fontWeight: '600', marginTop: 2 }}>{lengthOf(plan.days)} · 0 commission</Text>
          </View>
          <TouchableOpacity
            onPress={() => confirmBuy(plan)}
            disabled={!!buyingId}
            accessibilityRole="button"
            accessibilityLabel={`Buy ${plan.name} for ${plan.price} rupees`}
            style={{ backgroundColor: '#083281', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14, minWidth: 92, alignItems: 'center', opacity: buyingId && buyingId !== plan.id ? 0.5 : 1 }}
          >
            {buyingId === plan.id ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 13 }}>{'₹'}{plan.price.toFixed(2)}</Text>
            )}
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
};

export default DeliveryPlans;
