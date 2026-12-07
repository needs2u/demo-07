import React, { useEffect, useMemo, useState } from 'react';
import { Text, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { pgApi, dueShort, errorText, inr, dayLabel, todayStr } from './pgApi';
import { Screen, Loading, Card, Field, SelectField, DateField, Chips, Label, Button, BottomBar, Empty, NAVY } from './components';

const METHODS = [
  { value: 'cash', label: 'Cash', icon: 'ellipse-outline' },
  { value: 'upi', label: 'UPI', icon: 'ellipse-outline' },
  { value: 'online', label: 'Online', icon: 'ellipse-outline' },
  { value: 'bank', label: 'Bank', icon: 'ellipse-outline' },
];

// A payment the owner received (cash, UPI …) against one month's rent.
export default function PgRecordPaymentScreen({ navigation, route }) {
  const { pgId, tenantId: presetTenant, dueId: presetDue } = route.params || {};
  const [dues, setDues] = useState(null);
  const [tenantId, setTenantId] = useState(presetTenant || null);
  const [dueId, setDueId] = useState(presetDue || null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [paidOn, setPaidOn] = useState(todayStr());
  const [receiptNo, setReceiptNo] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    pgApi.unpaidDues(pgId)
      .then((list) => {
        setDues(list);
        // Oldest unpaid month first when only the tenant is known.
        if (presetTenant && !presetDue) {
          const first = list.find((d) => d.tenantId === presetTenant);
          if (first) setDueId(first.id);
        }
      })
      .catch((e) => {
        Alert.alert('Could not load', errorText(e));
        navigation.goBack();
      });
  }, [pgId]); // eslint-disable-line react-hooks/exhaustive-deps

  const due = dues?.find((d) => d.id === dueId);
  useEffect(() => { if (due) setAmount(String(due.balance)); }, [dueId, !!due]); // eslint-disable-line react-hooks/exhaustive-deps

  const tenantOptions = useMemo(() => {
    const seen = new Map();
    for (const d of dues || []) {
      const s = seen.get(d.tenantId) || { value: d.tenantId, label: d.tenant?.name, total: 0, room: d.tenant?.roomNo, bed: d.tenant?.bedLabel, left: d.tenant?.status === 'exited' };
      s.total += d.balance;
      seen.set(d.tenantId, s);
    }
    return [...seen.values()].map((s) => ({ ...s, sub: `Room ${s.room || '-'} · Bed ${s.bed || '-'} · ${inr(s.total)} due${s.left ? ' · left' : ''}` })).sort((a, b) => a.label.localeCompare(b.label));
  }, [dues]);

  const monthOptions = (dues || []).filter((d) => d.tenantId === tenantId).map((d) => ({
    value: d.id,
    label: `${dueShort(d)}: ${inr(d.balance)}`,
    sub: `Due ${dayLabel(d.dueDate)}${d.overdue ? ' · overdue' : ''}${d.status === 'partial' ? ` · ${inr(d.paidAmount)} paid` : ''}`,
  }));

  const save = async () => {
    const n = Number(amount);
    if (!due) return Alert.alert('Month', 'Please choose the month this payment is for.');
    if (!n || n <= 0) return Alert.alert('Amount', 'Please enter the amount received.');
    if (n > due.balance) return Alert.alert('Amount too high', `Only ${inr(due.balance)} is left for ${dueShort(due)}. Record the rest against the next one.`);
    setSaving(true);
    try {
      const p = await pgApi.recordPayment(pgId, { dueId, amount: n, method, paidOn, receiptNo, note });
      Alert.alert('Payment saved', `${inr(p.amount)} from ${due.tenant?.name} for ${dueShort(due)}. Receipt ${p.receiptNo}.`);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  if (!dues) return <Screen title="Record Payment" onBack={() => navigation.goBack()}><Loading /></Screen>;

  if (!dues.length) {
    return (
      <Screen title="Record Payment" onBack={() => navigation.goBack()}>
        <Empty icon="checkmark-done-circle-outline" title="Nothing due" body="Every tenant's rent is paid up to this month." />
      </Screen>
    );
  }

  return (
    <Screen title="Record Payment" onBack={() => navigation.goBack()}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <SelectField label="Tenant" required value={tenantId} options={tenantOptions} onChange={(v) => { setTenantId(v); const first = dues.find((d) => d.tenantId === v); setDueId(first?.id || null); }} placeholder="Choose a tenant" emptyText="No rent due." />
          {tenantId ? (
            <SelectField label="For month" required value={dueId} options={monthOptions} onChange={setDueId} placeholder="Choose the month" emptyText="Nothing due for this tenant." />
          ) : null}
          {due ? (
            <Card className="mb-4 py-3" style={{ backgroundColor: '#EEF2FB', borderColor: '#DCE3F3' }}>
              <Text className="text-xs text-slate-600">{`${dueShort(due)}${due.kind === 'rent' ? ' rent' : ''} ${inr(due.amount)}${due.paidAmount ? `, ${inr(due.paidAmount)} paid` : ''}`}</Text>
              <Text style={{ color: NAVY }} className="text-lg font-extrabold">{`${inr(due.balance)} left to pay`}</Text>
            </Card>
          ) : null}

          <Field label="Amount" required value={amount} onChangeText={(v) => setAmount(v.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" placeholder="₹" />
          <Label>Payment Method</Label>
          <Chips options={METHODS} value={method} onChange={setMethod} className="mb-4" />
          <DateField label="Payment Date" required value={paidOn} onChange={setPaidOn} maxDate={todayStr()} />
          <Field label="Receipt No. (Optional)" value={receiptNo} onChangeText={setReceiptNo} placeholder="Left empty: numbered for you (RCPT0001 …)" maxLength={30} autoCapitalize="characters" />
          <Field label="Note (Optional)" value={note} onChangeText={setNote} placeholder="e.g. UPI reference" maxLength={300} />
        </ScrollView>
      </KeyboardAvoidingView>
      <BottomBar><Button title="Save Payment" onPress={save} loading={saving} disabled={!due} /></BottomBar>
    </Screen>
  );
}
