// A tenant's ledger book: every rent month and extra charge (debit), every
// payment, deposit adjustment and waiver (credit), with the running balance,
// plus the security deposit. Owner (mode 'owner') can add a charge and record
// a payment; the tenant (mode 'tenant') sees the same book. Shares as a PDF.
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, RefreshControl, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, myPgApi, errorText, inr, dayLabel, todayStr } from './pgApi';
import { Screen, Loading, Card, Button, Sheet, Field, DateField, Chips, InfoRow, LedgerRows, Empty, NAVY, GREEN, RED } from './components';
import { sharePdf, tenantLedgerHtml } from './pgPrint';

const CHARGE_TYPES = ['Electricity', 'Food', 'Laundry', 'Maintenance', 'Damage', 'Late fee', 'Other'];

const ChargeSheet = ({ visible, onClose, onSave, minDate }) => {
  const [f, setF] = useState({ type: 'Electricity', other: '', amount: '', dueDate: todayStr(), note: '' });
  const [busy, setBusy] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const save = async () => {
    const title = f.type === 'Other' ? f.other.trim() : f.type;
    if (!title) return Alert.alert('What is it for?', 'Please type what this charge is for.');
    if (!Number(f.amount)) return Alert.alert('Amount', 'Please enter the amount.');
    setBusy(true);
    try {
      await onSave({ title, amount: Number(f.amount), dueDate: f.dueDate, note: f.note.trim() || undefined });
      setF({ type: 'Electricity', other: '', amount: '', dueDate: todayStr(), note: '' });
    } catch {
      // Already shown by onSave; the form keeps what was typed.
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Add a charge">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
          <Text className="text-[13px] font-semibold text-slate-600 mb-2">For</Text>
          <Chips options={CHARGE_TYPES.map((c) => ({ value: c, label: c }))} value={f.type} onChange={(type) => set({ type })} className="mb-4" />
          {f.type === 'Other' ? <Field label="What is it for?" required value={f.other} onChangeText={(other) => set({ other })} placeholder="e.g. Room key replacement" maxLength={80} /> : null}
          <Field label="Amount (₹)" required value={f.amount} onChangeText={(v) => set({ amount: v.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" placeholder="0" />
          <DateField label="Due date" required value={f.dueDate} onChange={(dueDate) => set({ dueDate })} minDate={minDate} />
          <Field label="Note" value={f.note} onChangeText={(note) => set({ note })} placeholder="e.g. Meter 1240 to 1310 units" maxLength={300} />
          <Button title="Add charge" onPress={save} loading={busy} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Sheet>
  );
};

export default function PgLedgerScreen({ navigation, route }) {
  const { mode = 'owner', pgId, tenantId, addCharge } = route.params;
  const owner = mode === 'owner';
  const [l, setL] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [charging, setCharging] = useState(!!addCharge);

  const load = useCallback(async () => {
    try {
      setL(await (owner ? pgApi.tenantLedger(pgId, tenantId) : myPgApi.ledger(tenantId)));
    } catch (e) {
      Alert.alert('Could not load the ledger', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [owner, pgId, tenantId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const saveCharge = async (body) => {
    try {
      await pgApi.addCharge(pgId, tenantId, body);
      setCharging(false);
      load();
    } catch (e) {
      Alert.alert('Could not add the charge', errorText(e));
      throw e;
    }
  };

  const pdf = l ? (
    <TouchableOpacity onPress={() => sharePdf(tenantLedgerHtml(l), `ledger-${l.tenant.name}`)} hitSlop={10} accessibilityLabel="Share as PDF">
      <Ionicons name="share-outline" size={22} color={NAVY} />
    </TouchableOpacity>
  ) : null;

  if (!l) return <Screen title="Ledger Book" onBack={() => navigation.goBack()}><Loading /></Screen>;
  const due = l.totals.balance;

  return (
    <Screen title="Ledger Book" onBack={() => navigation.goBack()} right={pdf}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
        <Card style={{ backgroundColor: NAVY, borderColor: NAVY }}>
          <Text className="text-[13px]" style={{ color: '#C7D2FE' }}>{owner ? `${l.tenant.name} · Room ${l.tenant.roomNo || '-'}` : l.pg.title}</Text>
          <Text className="text-[13px] mt-3" style={{ color: '#C7D2FE' }}>{due > 0 ? 'Balance due' : due < 0 ? 'Paid in advance' : 'All settled'}</Text>
          <Text className="text-3xl font-extrabold text-white mt-0.5">{inr(Math.abs(due))}</Text>
          <View className="flex-row mt-3 pt-3" style={{ borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.15)', gap: 8 }}>
            {[['Rent', l.totals.rent], ['Charges', l.totals.charges], ['Paid', l.totals.paid + l.totals.fromDeposit]].map(([k, v]) => (
              <View key={k} className="flex-1">
                <Text className="text-[11px]" style={{ color: '#C7D2FE' }}>{k}</Text>
                <Text className="text-[15px] font-bold text-white">{inr(v)}</Text>
              </View>
            ))}
          </View>
        </Card>

        {owner && l.tenant.status !== 'exited' ? (
          <View className="flex-row mt-3" style={{ gap: 10 }}>
            <Button title="Add charge" icon="add-circle-outline" variant="outline" className="flex-1" onPress={() => setCharging(true)} />
            <Button title="Record payment" icon="cash-outline" className="flex-1" onPress={() => navigation.navigate('PgRecordPayment', { pgId, tenantId })} />
          </View>
        ) : owner ? (
          <Button title="Add charge" icon="add-circle-outline" variant="outline" className="mt-3" onPress={() => setCharging(true)} />
        ) : null}

        <Text className="text-[15px] font-bold text-slate-800 mt-5 mb-2">Entries</Text>
        {l.entries.length ? <LedgerRows entries={l.entries} inr={inr} /> : <Empty icon="book-outline" title="No entries yet" body="Rent starts from the joining date." />}
        <Text className="text-xs text-slate-400 mt-2 text-center">Debit is what is owed, credit is what is paid. Balance is what is left to pay.</Text>

        <Text className="text-[15px] font-bold text-slate-800 mt-5 mb-2">Security deposit</Text>
        <Card className="py-2">
          <InfoRow label={`Received on ${dayLabel(l.deposit.receivedOn)}`} value={inr(l.deposit.amount)} />
          <InfoRow label="Adjusted against dues" value={inr(l.deposit.adjusted)} />
          <InfoRow label={l.deposit.refundedOn ? `Refunded on ${dayLabel(l.deposit.refundedOn)}` : 'Refunded'} value={inr(l.deposit.refunded)} />
          <InfoRow label="Still held by the owner" value={inr(l.deposit.held)} valueColor={l.deposit.held > 0 ? GREEN : '#1E293B'} />
        </Card>
        {l.totals.waived ? <Text className="text-xs text-slate-500 mt-2">{`${inr(l.totals.waived)} was waived by the owner.`}</Text> : null}
        {due > 0 && !owner ? <Text className="text-xs mt-3 text-center" style={{ color: RED }}>Pay your owner and they will record it here.</Text> : null}
      </ScrollView>
      {owner ? <ChargeSheet visible={charging} onClose={() => setCharging(false)} onSave={saveCharge} minDate={l.tenant.joinDate} /> : null}
    </Screen>
  );
}
