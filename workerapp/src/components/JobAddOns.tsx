import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { api } from '../lib/api';
import { COLORS } from '../theme/colors';

// Services the customer asks to add while this job is under way.
//
//   mode "live"     during the job: each new request with Accept and
//                   Decline, and a short list of what has been accepted.
//   mode "summary"  on the final bill: what was accepted, and how much of
//                   it the partner has to collect from the customer.
//
// Nothing is drawn when the job has no add-ons. The list is re-read every
// few seconds, so a new request appears by itself.

interface AddOn {
  id: string;
  name: string;
  quantity: number;
  totalAmount: number;
  paymentMethod: 'Wallet' | 'COD';
  status: 'Requested' | 'Accepted' | 'Declined' | 'Cancelled';
}

interface Props {
  bookingId: string;
  mode: 'live' | 'summary';
  // Called after the partner accepts or declines, so the screen can re-read
  // the job: an accepted add-on changes the job's total and earnings.
  onChanged?: () => void;
}

const money = (n: number) => `₹${Number(n || 0).toFixed(2)}`;

export const JobAddOns: React.FC<Props> = ({ bookingId, mode, onChanged }) => {
  const [addOns, setAddOns] = useState<AddOn[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const seenAccepted = useRef<string>('');

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/api/bookings/${bookingId}/addons`);
      const list: AddOn[] = Array.isArray(res.data?.addOns) ? res.data.addOns : [];
      setAddOns(list);
      // An add-on the customer withdrew, or one accepted from another
      // device, also changes the job's figures.
      const signature = list.filter((a) => a.status === 'Accepted').map((a) => a.id).sort().join(',');
      if (seenAccepted.current && seenAccepted.current !== signature) onChanged?.();
      seenAccepted.current = signature || ' ';
    } catch {
      // Not reachable just now; the next round tries again.
    }
  }, [bookingId, onChanged]);

  useEffect(() => {
    seenAccepted.current = '';
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [load]);

  const respond = async (addOn: AddOn, action: 'accept' | 'decline') => {
    setBusy(addOn.id);
    try {
      await api.patch(`/api/bookings/${bookingId}/addons/${addOn.id}`, { action });
      await load();
      onChanged?.();
    } catch (err: any) {
      Alert.alert('Could not update', err?.response?.data?.message || 'Please try again.');
      load();
    } finally {
      setBusy(null);
    }
  };

  const requested = addOns.filter((a) => a.status === 'Requested');
  const accepted = addOns.filter((a) => a.status === 'Accepted');
  const toCollect = accepted.filter((a) => a.paymentMethod === 'COD').reduce((sum, a) => sum + a.totalAmount, 0);
  const paidByWallet = accepted.filter((a) => a.paymentMethod === 'Wallet').reduce((sum, a) => sum + a.totalAmount, 0);

  if (mode === 'summary') {
    if (accepted.length === 0) return null;
    return (
      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>Add-ons done on this job</Text>
        {accepted.map((a) => (
          <View key={a.id} style={styles.summaryRow}>
            <Text style={styles.summaryName} numberOfLines={2}>{a.name}{a.quantity > 1 ? ` × ${a.quantity}` : ''}</Text>
            <Text style={styles.summaryAmount}>{money(a.totalAmount)}</Text>
          </View>
        ))}
        <Text style={styles.summaryNote}>These are already included in the total above.</Text>
        {paidByWallet > 0 && <Text style={styles.summaryPaid}>{money(paidByWallet)} was paid from the customer's wallet.</Text>}
        {toCollect > 0 && (
          <View style={styles.collectBox}>
            <Text style={styles.collectText}>Collect {money(toCollect)} from the customer for add-ons</Text>
            <Text style={styles.collectSub}>In cash or by UPI. This is on top of anything already paid online.</Text>
          </View>
        )}
      </View>
    );
  }

  if (requested.length === 0 && accepted.length === 0) return null;
  return (
    <View style={styles.live}>
      {requested.map((a) => (
        <View key={a.id} style={styles.request}>
          <Text style={styles.requestLabel}>Customer wants to add</Text>
          <Text style={styles.requestName}>{a.name}{a.quantity > 1 ? ` × ${a.quantity}` : ''}</Text>
          <Text style={styles.requestMeta}>
            {money(a.totalAmount)} · {a.paymentMethod === 'Wallet' ? 'Paid from wallet' : 'Collect from customer at the end'}
          </Text>
          <View style={styles.buttons}>
            <TouchableOpacity style={[styles.button, styles.decline]} disabled={busy === a.id} onPress={() => respond(a, 'decline')}>
              <Text style={styles.declineText}>Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, styles.accept]} disabled={busy === a.id} onPress={() => respond(a, 'accept')}>
              {busy === a.id ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.acceptText}>Accept</Text>}
            </TouchableOpacity>
          </View>
        </View>
      ))}
      {accepted.length > 0 && (
        <View style={styles.acceptedBox}>
          <Text style={styles.acceptedTitle}>Add-ons to do ({accepted.length})</Text>
          {accepted.map((a) => (
            <Text key={a.id} style={styles.acceptedLine} numberOfLines={1}>
              • {a.name}{a.quantity > 1 ? ` × ${a.quantity}` : ''} · {money(a.totalAmount)}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  live: { paddingHorizontal: 12, paddingTop: 10, backgroundColor: '#F6F9FE' },
  request: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 14, padding: 12, marginBottom: 10 },
  requestLabel: { fontSize: 11, color: '#B45309', fontWeight: '500' },
  requestName: { fontSize: 15, color: COLORS.textPrimary, fontWeight: '700', marginTop: 2 },
  requestMeta: { fontSize: 12.5, color: '#475569', marginTop: 3 },
  buttons: { flexDirection: 'row', marginTop: 10 },
  button: { flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  decline: { borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FFFFFF', marginRight: 8 },
  declineText: { color: '#DC2626', fontWeight: '700', fontSize: 13.5 },
  accept: { backgroundColor: '#16A34A' },
  acceptText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  acceptedBox: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 12, padding: 10, marginBottom: 10 },
  acceptedTitle: { fontSize: 12, color: '#047857', fontWeight: '500', marginBottom: 2 },
  acceptedLine: { fontSize: 12.5, color: '#065F46', marginTop: 2 },

  summary: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
  summaryTitle: { fontSize: 13, color: COLORS.textPrimary, fontWeight: '500', marginBottom: 4 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 4 },
  summaryName: { flex: 1, fontSize: 12.5, color: COLORS.textSecondary, marginRight: 10 },
  summaryAmount: { fontSize: 12.5, color: COLORS.textPrimary, fontWeight: '500' },
  summaryNote: { fontSize: 11, color: COLORS.textMuted, marginTop: 6 },
  summaryPaid: { fontSize: 12, color: '#047857', marginTop: 4 },
  collectBox: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 12, padding: 12, marginTop: 10 },
  collectText: { fontSize: 14, color: '#92400E', fontWeight: '700' },
  collectSub: { fontSize: 11.5, color: '#B45309', marginTop: 3 },
});

export default JobAddOns;
