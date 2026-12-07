import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, dueShort, errorText, inr, dayLabel, monthLabel, thisMonth, METHOD_LABEL } from './pgApi';
import { Screen, Loading, Card, Button, BottomBar, Segments, MonthSwitcher, StatusPill, Avatar, Empty, Sheet, Field, CallButtons, dueStatus, NAVY, GREEN, RED, AMBER } from './components';

// Change one month's rent, or waive it.
const DueSheet = ({ due, onClose, onSaved, pgId }) => {
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  React.useEffect(() => { if (due) setAmount(String(due.amount)); }, [due]);
  if (!due) return null;
  const run = async (body) => {
    setBusy(true);
    try {
      await pgApi.updateDue(pgId, due.id, body);
      onClose();
      onSaved();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet visible={!!due} onClose={onClose} title={`${due.tenant?.name} · ${dueShort(due)}`}>
      <View className="p-4">
        <Field label={due.kind === 'charge' ? 'Amount of this charge' : 'Rent for this month'} value={amount} onChangeText={(v) => setAmount(v.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" hint={due.paidAmount ? `${inr(due.paidAmount)} is already paid.` : 'For example, a part month or a discount.'} />
        <Button title="Save amount" onPress={() => run({ amount: Number(amount || 0) })} loading={busy} />
        {due.status === 'waived' ? (
          <Button title="Undo waive" variant="outline" className="mt-2.5" onPress={() => run({ waived: false })} />
        ) : !due.paidAmount ? (
          <Button title={due.kind === 'charge' ? 'Waive this charge' : 'Waive this month'} variant="danger" className="mt-2.5" onPress={() => run({ waived: true })} />
        ) : null}
      </View>
    </Sheet>
  );
};

export default function PgPaymentsScreen({ navigation, route }) {
  const { pgId } = route.params;
  const [tab, setTab] = useState('month');
  const [month, setMonth] = useState(thisMonth());
  const [dues, setDues] = useState(null);
  const [received, setReceived] = useState(null);
  const [history, setHistory] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [editDue, setEditDue] = useState(null);

  const load = useCallback(async () => {
    try {
      if (tab === 'month') {
        const [d, p] = await Promise.all([pgApi.dues(pgId, month), pgApi.payments(pgId, month)]);
        setDues(d);
        setReceived(p);
      } else {
        setHistory(await pgApi.paymentMonths(pgId));
      }
    } catch (e) {
      Alert.alert('Could not load payments', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [pgId, tab, month]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const changeMonth = (m) => { setDues(null); setReceived(null); setMonth(m); };

  return (
    <Screen title="Rent Payments" onBack={() => navigation.goBack()}>
      <View className="px-4 pt-3 pb-3 bg-white border-b border-slate-200">
        <Segments options={[{ value: 'month', label: 'This Month' }, { value: 'history', label: 'History' }]} value={tab} onChange={setTab} />
        {tab === 'month' ? <View className="mt-2.5"><MonthSwitcher month={month} onChange={changeMonth} /></View> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
        {tab === 'month' ? (!dues ? <Loading /> : (
          <>
            <View className="flex-row" style={{ gap: 8 }}>
              <Card className="flex-1 py-3">
                <Text className="text-xs text-slate-500">Collected</Text>
                <Text style={{ color: GREEN }} className="text-lg font-extrabold">{inr(dues.totals.collected)}</Text>
                <Text className="text-[11px] text-slate-400">{`of ${inr(dues.totals.expected)}`}</Text>
              </Card>
              <Card className="flex-1 py-3">
                <Text className="text-xs text-slate-500">Pending</Text>
                <Text style={{ color: dues.totals.pending ? AMBER : GREEN }} className="text-lg font-extrabold">{inr(dues.totals.pending)}</Text>
                <Text className="text-[11px]" style={{ color: dues.totals.overdue ? RED : '#94A3B8' }}>{dues.totals.overdue ? `${dues.totals.overdue} overdue` : `${dues.totals.paid} paid`}</Text>
              </Card>
            </View>

            <Text className="text-[15px] font-bold text-slate-800 mt-4 mb-2">{`Rent & charges for ${monthLabel(month)}`}</Text>
            {dues.dues.length ? dues.dues.map((d) => (
              <Card
                key={d.id}
                className="mb-2 flex-row items-center py-3"
                onPress={() => (d.balance > 0 ? navigation.navigate('PgRecordPayment', { pgId, tenantId: d.tenantId, dueId: d.id }) : navigation.navigate('PgTenantDetail', { pgId, tenantId: d.tenantId }))}
              >
                <Avatar name={d.tenant?.name} photo={d.tenant?.photo} size={40} />
                <View className="flex-1 ml-3">
                  <Text className="text-[15px] font-bold text-slate-800" numberOfLines={1}>{d.tenant?.name}</Text>
                  <Text className="text-xs text-slate-500">{`${d.kind === 'charge' ? `${d.title} · ` : ''}Room ${d.tenant?.roomNo || '-'} · Due ${dayLabel(d.dueDate)}`}</Text>
                </View>
                <View className="items-end mr-1">
                  <Text className="text-[15px] font-bold text-slate-800">{inr(d.status === 'partial' ? d.balance : d.amount)}</Text>
                  <View className="mt-1"><StatusPill status={dueStatus(d)} /></View>
                </View>
                {d.balance > 0 ? <CallButtons phone={d.tenant?.phone} size={32} style={{ marginLeft: 6 }} /> : null}
                <TouchableOpacity onPress={() => setEditDue(d)} hitSlop={10} className="pl-2"><Ionicons name="ellipsis-vertical" size={18} color="#94A3B8" /></TouchableOpacity>
              </Card>
            )) : <Empty icon="cash-outline" title="No rent this month" body="Rent shows here once tenants are added." />}

            {received?.payments?.length ? (
              <>
                <Text className="text-[15px] font-bold text-slate-800 mt-4 mb-2">{`Received in ${monthLabel(month)}: ${inr(received.total)}`}</Text>
                <Card className="py-1">
                  {received.payments.map((p, i) => (
                    <TouchableOpacity key={p.id} onPress={() => navigation.navigate('PgTenantDetail', { pgId, tenantId: p.tenantId })} className={`flex-row items-center py-3 ${i ? 'border-t border-slate-100' : ''}`}>
                      <View className="flex-1">
                        <Text className="text-[14px] font-semibold text-slate-800">{`${p.tenant?.name} · ${inr(p.amount)}`}</Text>
                        <Text className="text-xs text-slate-500 mt-0.5">{[dayLabel(p.paidOn), METHOD_LABEL[p.method] || p.method, p.receiptNo].filter(Boolean).join(' · ')}</Text>
                      </View>
                      <Ionicons name="checkmark-circle" size={20} color={GREEN} />
                    </TouchableOpacity>
                  ))}
                </Card>
              </>
            ) : null}
          </>
        )) : (!history ? <Loading /> : history.length ? history.map((h) => {
          const pct = h.expected ? Math.min(100, Math.round((h.collected / h.expected) * 100)) : 0;
          return (
            <Card key={h.month} className="mb-2.5" onPress={() => { changeMonth(h.month); setTab('month'); }}>
              <View className="flex-row items-center justify-between">
                <Text className="text-[15px] font-bold text-slate-800">{monthLabel(h.month)}</Text>
                <StatusPill status={h.collected >= h.expected ? 'paid' : 'pending'} label={h.collected >= h.expected ? 'All paid' : `${inr(h.expected - h.collected)} pending`} />
              </View>
              <Text className="text-xs text-slate-500 mt-1">{`${inr(h.collected)} collected of ${inr(h.expected)} · ${h.dues} tenant${h.dues === 1 ? '' : 's'}`}</Text>
              <View className="h-2 bg-slate-100 rounded-full mt-2 overflow-hidden"><View style={{ width: `${pct}%`, backgroundColor: GREEN }} className="h-full" /></View>
            </Card>
          );
        }) : <Empty icon="time-outline" title="No history yet" />)}
      </ScrollView>

      <BottomBar><Button title="Record Payment" icon="add-circle-outline" onPress={() => navigation.navigate('PgRecordPayment', { pgId })} /></BottomBar>
      <DueSheet due={editDue} onClose={() => setEditDue(null)} onSaved={load} pgId={pgId} />
    </Screen>
  );
}
