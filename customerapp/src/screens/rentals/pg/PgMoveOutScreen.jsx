import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { pgApi, errorText, inr, dayLabel, todayStr } from './pgApi';
import { Screen, Loading, Card, Field, SelectField, DateField, Button, BottomBar, Avatar, InfoRow, GREEN, RED } from './components';

const REASONS = ['Completed Studies', 'Job change', 'Moving to another city', 'Found another place', 'Personal reasons', 'Asked to leave', 'Other'].map((v) => ({ value: v, label: v }));

// Checking a tenant out: rent owed up to the last day is taken from the
// deposit, the rest is refunded, and the bed becomes vacant.
export default function PgMoveOutScreen({ navigation, route }) {
  const { pgId, tenantId } = route.params;
  const [t, setT] = useState(null);
  const [exitDate, setExitDate] = useState(null);
  const [reason, setReason] = useState(null);
  const [settlement, setSettlement] = useState(null);
  const [refund, setRefund] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    pgApi.tenant(pgId, tenantId)
      .then((tenant) => {
        setT(tenant);
        setExitDate(tenant.lastDay || todayStr());
      })
      .catch((e) => {
        Alert.alert('Could not load', errorText(e));
        navigation.goBack();
      });
  }, [pgId, tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!exitDate) return;
    setSettlement(null);
    pgApi.settlement(pgId, tenantId, exitDate)
      .then((s) => {
        setSettlement(s);
        setRefund(String(s.depositRefund));
      })
      .catch((e) => Alert.alert('Could not work out the settlement', errorText(e)));
  }, [pgId, tenantId, exitDate]);

  if (!t) return <Screen title="Tenant Out" onBack={() => navigation.goBack()}><Loading /></Screen>;

  const refundNum = Number(refund || 0);
  const kept = settlement ? Math.max(0, settlement.deposit - refundNum) : 0;
  const dueFromTenant = settlement ? Math.max(0, settlement.owed - kept) : 0;
  const extraKept = settlement ? Math.max(0, kept - settlement.owed) : 0;

  const confirm = () => {
    if (settlement && refundNum > settlement.deposit) return Alert.alert('Refund too high', `The refund cannot be more than the deposit (${inr(settlement.deposit)}).`);
    Alert.alert(`Check out ${t.name}?`, `Last day ${dayLabel(exitDate)}. Bed ${t.roomNo}-${t.bedLabel} becomes vacant.${dueFromTenant ? ` ${inr(dueFromTenant)} stays due from the tenant.` : ''}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm Exit', style: 'destructive', onPress: async () => {
          setSaving(true);
          try {
            await pgApi.checkout(pgId, tenantId, { exitDate, reason, depositRefund: refundNum });
            navigation.goBack();
          } catch (e) {
            Alert.alert('Could not check out', errorText(e));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <Screen title="Tenant Out" onBack={() => navigation.goBack()}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Card className="flex-row items-center mb-4">
            <Avatar name={t.name} photo={t.photo} size={56} />
            <View className="ml-3">
              <Text className="text-[17px] font-extrabold text-slate-800">{t.name}</Text>
              <Text className="text-[13px] text-slate-500">{`Room ${t.roomNo} - Bed ${t.bedLabel}`}</Text>
            </View>
          </Card>

          <DateField label="Last Day" required value={exitDate} onChange={setExitDate} minDate={t.joinDate} />
          <SelectField label="Reason" value={reason} options={REASONS} onChange={setReason} placeholder="Choose a reason" />

          {!settlement ? <View className="py-6"><Loading /></View> : (
            <>
              <Card className="py-2 mb-4">
                <InfoRow label="Rent owed up to last day" value={inr(settlement.owed)} valueColor={settlement.owed ? RED : GREEN} />
                <InfoRow label="Security deposit held" value={inr(settlement.deposit)} />
              </Card>
              <Field
                label="Security Deposit Refund"
                value={refund}
                onChangeText={(v) => setRefund(v.replace(/[^\d.]/g, ''))}
                keyboardType="decimal-pad"
                hint={`Suggested ${inr(settlement.depositRefund)} (deposit minus rent owed). Lower it to keep money for damages.`}
              />
              <Card style={{ backgroundColor: dueFromTenant ? '#FEF2F2' : '#F0FDF4', borderColor: dueFromTenant ? '#FECACA' : '#BBF7D0' }}>
                <Text className="text-[13px] text-slate-600">Final Settlement</Text>
                <Text style={{ color: dueFromTenant ? RED : GREEN }} className="text-xl font-extrabold mt-0.5">
                  {dueFromTenant ? `${inr(dueFromTenant)} (Due from Tenant)` : refundNum ? `Refund ${inr(refundNum)} to tenant` : 'All settled'}
                </Text>
                {extraKept ? <Text className="text-xs text-slate-500 mt-1">{`${inr(extraKept)} of the deposit is kept beyond rent owed.`}</Text> : null}
              </Card>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <BottomBar><Button title="Confirm Exit" onPress={confirm} loading={saving} disabled={!settlement || !exitDate} variant="primary" /></BottomBar>
    </Screen>
  );
}
