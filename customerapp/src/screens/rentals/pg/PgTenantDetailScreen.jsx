import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Linking, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, dueShort, errorText, inr, dayLabel, thisMonth, todayStr, METHOD_LABEL } from './pgApi';
import { Screen, Loading, Card, Button, Segments, StatusPill, Avatar, InfoRow, Sheet, DateField, MonthSwitcher, Empty, PhotoStrip, CallButtons, phoneLabel, dueStatus, NAVY, GREEN, RED, AMBER } from './components';

const AttendanceTab = ({ pgId, tenantId }) => {
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState(null);
  useEffect(() => {
    setData(null);
    pgApi.tenantAttendance(pgId, tenantId, month).then(setData).catch((e) => Alert.alert('Could not load attendance', errorText(e)));
  }, [pgId, tenantId, month]);
  return (
    <View>
      <MonthSwitcher month={month} onChange={setMonth} max={thisMonth()} />
      {!data ? <View className="py-10"><Loading /></View> : (
        <>
          <View className="flex-row mt-3" style={{ gap: 8 }}>
            {[['Present', data.counts.present, GREEN], ['Absent', data.counts.absent, RED], ['On leave', data.counts.leave, AMBER]].map(([label, n, color]) => (
              <Card key={label} className="flex-1 items-center py-3">
                <Text style={{ color }} className="text-xl font-extrabold">{n}</Text>
                <Text className="text-xs text-slate-500">{label}</Text>
              </Card>
            ))}
          </View>
          {data.days.length ? (
            <Card className="mt-3 py-1">
              {data.days.slice().reverse().map((d, i) => (
                <View key={d.date} className={`flex-row items-center justify-between py-2.5 ${i ? 'border-t border-slate-100' : ''}`}>
                  <Text className="text-[14px] text-slate-700">{dayLabel(d.date)}</Text>
                  <StatusPill status={d.status} />
                </View>
              ))}
            </Card>
          ) : <Text className="text-sm text-slate-500 text-center py-8">No attendance marked this month.</Text>}
        </>
      )}
    </View>
  );
};

export default function PgTenantDetailScreen({ navigation, route }) {
  const { pgId, tenantId } = route.params;
  const [t, setT] = useState(null);
  const [tab, setTab] = useState('overview');
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setT(await pgApi.tenant(pgId, tenantId));
    } catch (e) {
      Alert.alert('Could not load tenant', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [pgId, tenantId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!t) return <Screen title="Tenant Details" onBack={() => navigation.goBack()}><Loading /></Screen>;

  const staying = t.status !== 'exited';

  const giveNotice = async () => {
    setBusy(true);
    try {
      await pgApi.giveNotice(pgId, tenantId, notice);
      setNotice(null);
      load();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const withdrawNotice = () => Alert.alert('Withdraw notice?', `${t.name} stays on as an active tenant.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Withdraw', onPress: async () => { try { await pgApi.withdrawNotice(pgId, tenantId); load(); } catch (e) { Alert.alert('Could not save', errorText(e)); } } },
  ]);
  // WhatsApp message to the tenant: install the app and sign in with this number.
  const invite = () => {
    const text = encodeURIComponent(`Hi ${t.name}, see your room, rent, receipts and attendance for your PG on the Needs2U app. Install it from https://play.google.com/store/apps/details?id=com.needs2u.customer and sign in with ${t.phone}, then open Profile → My PG.`);
    Linking.openURL(`https://wa.me/91${t.phone}?text=${text}`).catch(() => Alert.alert('WhatsApp is not available', 'Ask the tenant to install Needs2U and sign in with their mobile number.'));
  };
  const deleteCharge = (d) => Alert.alert('Delete this charge?', `${d.title}: ${inr(d.amount)}`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { try { await pgApi.deleteCharge(pgId, d.id); load(); } catch (e) { Alert.alert('Could not delete', errorText(e)); } } },
  ]);
  const deletePayment = (p) => Alert.alert('Delete this payment?', `${inr(p.amount)} on ${dayLabel(p.paidOn)}${p.receiptNo ? ` (${p.receiptNo})` : ''}. The month goes back to unpaid.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { try { await pgApi.deletePayment(pgId, p.id); load(); } catch (e) { Alert.alert('Could not delete', errorText(e)); } } },
  ]);

  return (
    <Screen
      title="Tenant Details"
      onBack={() => navigation.goBack()}
      right={staying ? <TouchableOpacity onPress={() => navigation.navigate('PgTenantForm', { pgId, tenantId })} hitSlop={10}><Ionicons name="create-outline" size={22} color={NAVY} /></TouchableOpacity> : null}
    >
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
        <Card className="flex-row items-center">
          <Avatar name={t.name} photo={t.photo} size={64} />
          <View className="flex-1 ml-3.5">
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-extrabold text-slate-800 flex-1 mr-2" numberOfLines={1}>{t.name}</Text>
              <StatusPill status={t.status} />
            </View>
            <Text className="text-[13px] text-slate-600 mt-0.5">{`Room ${t.roomNo || '-'} - Bed ${t.bedLabel || '-'}`}</Text>
            <Text className="text-[13px] text-slate-500">{`Joined: ${dayLabel(t.joinDate)}`}</Text>
            <View className="flex-row items-center justify-between mt-1.5">
              <Text className="text-[14px] font-bold text-slate-800">{phoneLabel(t.phone)}</Text>
              <CallButtons phone={t.phone} whatsapp size={34} />
            </View>
            <View className="flex-row items-center mt-1">
              <Ionicons name={t.linkedAccount ? 'phone-portrait' : 'phone-portrait-outline'} size={13} color={t.linkedAccount ? GREEN : '#94A3B8'} />
              <Text className="text-xs ml-1" style={{ color: t.linkedAccount ? GREEN : '#64748B' }}>{t.linkedAccount ? 'Using the app' : 'Not on the app yet'}</Text>
              {!t.linkedAccount && staying ? (
                <TouchableOpacity onPress={invite} hitSlop={8} className="ml-2">
                  <Text style={{ color: NAVY }} className="text-xs font-bold">Invite</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </Card>

        <Segments
          className="mt-3"
          options={[{ value: 'overview', label: 'Overview' }, ...(t.planFeatures?.attendance === false ? [] : [{ value: 'attendance', label: 'Attendance' }]), { value: 'payments', label: 'Payments' }]}
          value={tab}
          onChange={setTab}
        />

        <View className="mt-3">
          {tab === 'overview' ? (
            <>
              <Card className="py-2">
                <InfoRow label="Monthly Rent" value={inr(t.rent)} />
                <InfoRow label="Security Deposit" value={inr(t.deposit)} />
                <InfoRow label="Rent due on" value={`Day ${t.dueDay} of the month`} />
                <InfoRow label="Total paid" value={inr(t.totalPaid)} valueColor={GREEN} />
                <InfoRow label="Balance due" value={inr(t.balance)} valueColor={t.balance > 0 ? RED : GREEN} />
              </Card>

              {t.status === 'notice' ? (
                <Card className="mt-2.5 flex-row items-center" style={{ backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }}>
                  <Ionicons name="alert-circle-outline" size={22} color={AMBER} />
                  <Text className="flex-1 text-[13px] text-amber-800 ml-2">{`On notice. Last day: ${dayLabel(t.lastDay)}`}</Text>
                  <TouchableOpacity onPress={withdrawNotice}><Text className="text-[13px] font-bold" style={{ color: NAVY }}>Withdraw</Text></TouchableOpacity>
                </Card>
              ) : null}

              {!staying ? (
                <Card className="mt-2.5 py-2">
                  <InfoRow label="Left on" value={dayLabel(t.exitDate)} />
                  {t.exitReason ? <InfoRow label="Reason" value={t.exitReason} /> : null}
                  <InfoRow label="Deposit refunded" value={inr(t.depositRefund)} />
                  <InfoRow label="Still to pay" value={inr(t.balance)} valueColor={t.balance > 0 ? RED : GREEN} />
                </Card>
              ) : null}

              <Card className="mt-2.5 py-2">
                <View className="flex-row items-center justify-between py-2">
                  <Text className="text-[13px] text-slate-500">Mobile</Text>
                  <View className="flex-row items-center">
                    <Text className="text-[14px] font-bold text-slate-800 mr-2.5">{phoneLabel(t.phone)}</Text>
                    <CallButtons phone={t.phone} whatsapp size={32} />
                  </View>
                </View>
                {t.idNumberMasked ? <InfoRow label={t.idType || 'ID'} value={t.idNumberMasked} /> : null}
                {t.idProofs?.length ? (
                  <View className="py-2">
                    <Text className="text-[13px] text-slate-500 mb-2">ID proof photos</Text>
                    <PhotoStrip items={t.idProofs} urlOf={(k) => pgApi.fileUrl(pgId, k)} size={72} />
                  </View>
                ) : null}
                {t.emergencyName || t.emergencyPhone ? (
                  <View className="flex-row items-center justify-between py-2">
                    <Text className="text-[13px] text-slate-500">Emergency</Text>
                    <TouchableOpacity disabled={!t.emergencyPhone} onPress={() => Linking.openURL(`tel:${t.emergencyPhone}`)}>
                      <Text className="text-[14px] font-bold text-slate-800">{[t.emergencyName, t.emergencyPhone].filter(Boolean).join(' · ')}</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
                {t.note ? <Text className="text-[13px] text-slate-600 py-2">{t.note}</Text> : null}
              </Card>

              <View className="flex-row mt-4" style={{ gap: 10 }}>
                <Button title="Ledger Book" icon="book-outline" variant="outline" className="flex-1" onPress={() => navigation.navigate('PgLedger', { mode: 'owner', pgId, tenantId })} />
                {t.planFeatures?.agreements === false ? null : (
                  <Button title="Agreement" icon="document-text-outline" variant="outline" className="flex-1" onPress={() => navigation.navigate('PgAgreement', { mode: 'owner', pgId, tenantId })} />
                )}
              </View>
              {staying ? (
                <View className="mt-2.5" style={{ gap: 10 }}>
                  <Button title="Record Payment" icon="cash-outline" onPress={() => navigation.navigate('PgRecordPayment', { pgId, tenantId })} />
                  {t.status === 'active' ? <Button title="Give Notice" icon="calendar-outline" variant="outline" onPress={() => setNotice(todayStr())} /> : null}
                  <Button title="Check Out" icon="exit-outline" variant="danger" onPress={() => navigation.navigate('PgMoveOut', { pgId, tenantId })} />
                </View>
              ) : null}
            </>
          ) : tab === 'attendance' ? (
            <AttendanceTab pgId={pgId} tenantId={tenantId} />
          ) : (
            <>
              <View className="flex-row mb-3" style={{ gap: 10 }}>
                <Button title="Ledger Book" icon="book-outline" variant="outline" className="flex-1" onPress={() => navigation.navigate('PgLedger', { mode: 'owner', pgId, tenantId })} />
                <Button title="Add charge" icon="add-circle-outline" variant="outline" className="flex-1" onPress={() => navigation.navigate('PgLedger', { mode: 'owner', pgId, tenantId, addCharge: true })} />
              </View>
              <Text className="text-[15px] font-bold text-slate-800 mb-2">Rent and charges</Text>
              {t.dues.length ? t.dues.map((d) => (
                <Card
                  key={d.id}
                  className="mb-2 flex-row items-center py-3"
                  onPress={staying && d.balance > 0 ? () => navigation.navigate('PgRecordPayment', { pgId, tenantId, dueId: d.id }) : undefined}
                  onLongPress={d.kind === 'charge' && !d.paidAmount ? () => deleteCharge(d) : undefined}
                >
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-slate-800" numberOfLines={1}>{dueShort(d)}</Text>
                    <Text className="text-xs text-slate-500 mt-0.5">{d.status === 'partial' ? `${inr(d.paidAmount)} of ${inr(d.amount)} paid · due ${dayLabel(d.dueDate)}` : `Due ${dayLabel(d.dueDate)}`}</Text>
                  </View>
                  <Text className="text-[15px] font-bold text-slate-800 mr-2.5">{inr(d.amount)}</Text>
                  <StatusPill status={dueStatus(d)} />
                </Card>
              )) : <Empty icon="calendar-outline" title="No rent yet" body="Rent starts from the joining date." />}
              {t.dues.some((d) => d.kind === 'charge' && !d.paidAmount) ? <Text className="text-xs text-slate-400 text-center mt-1">Press and hold an unpaid charge to delete it.</Text> : null}

              {t.payments.length ? (
                <>
                  <Text className="text-[15px] font-bold text-slate-800 mt-4 mb-2">Payments received</Text>
                  <Card className="py-1">
                    {t.payments.map((p, i) => (
                      <TouchableOpacity key={p.id} onLongPress={() => deletePayment(p)} className={`flex-row items-center py-3 ${i ? 'border-t border-slate-100' : ''}`}>
                        <View className="flex-1">
                          <Text className="text-[14px] font-semibold text-slate-800">{`${inr(p.amount)} · ${METHOD_LABEL[p.method] || p.method}`}</Text>
                          <Text className="text-xs text-slate-500 mt-0.5">{[dayLabel(p.paidOn), p.forLabel ? `for ${p.forLabel.replace(/^Rent for /, '')}` : null, p.receiptNo].filter(Boolean).join(' · ')}</Text>
                        </View>
                        <Ionicons name="checkmark-circle" size={20} color={GREEN} />
                      </TouchableOpacity>
                    ))}
                  </Card>
                  <Text className="text-xs text-slate-400 text-center mt-2">Press and hold a payment to delete it.</Text>
                </>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>

      <Sheet visible={!!notice} onClose={() => setNotice(null)} title="Give notice">
        <View className="p-4">
          <Text className="text-sm text-slate-600 mb-3">{`${t.name} stays until the last day. Check them out on that day to free the bed.`}</Text>
          <DateField label="Last day" required value={notice} onChange={setNotice} minDate={t.joinDate} />
          <Button title="Save notice" onPress={giveNotice} loading={busy} />
        </View>
      </Sheet>
    </Screen>
  );
}
