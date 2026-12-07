import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pgApi, errorText, todayStr, shiftDay, dayLabelLong } from './pgApi';
import { Screen, Loading, Card, Button, BottomBar, Empty, Avatar, DateField, NAVY, GREEN, RED, AMBER } from './components';

const MARKS = [
  { value: 'present', label: 'Present', short: 'P', color: GREEN, bg: '#DCFCE7' },
  { value: 'absent', label: 'Absent', short: 'A', color: RED, bg: '#FEE2E2' },
  { value: 'leave', label: 'On Leave', short: 'L', color: AMBER, bg: '#FEF3C7' },
];

export default function PgAttendanceScreen({ navigation, route }) {
  const { pgId } = route.params;
  const [date, setDate] = useState(todayStr());
  const [rows, setRows] = useState(null);
  const [saved, setSaved] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setRows(null);
    try {
      const data = await pgApi.attendance(pgId, date);
      setRows(data.tenants);
      setSaved(Object.fromEntries(data.tenants.map((t) => [t.tenantId, t.status])));
    } catch (e) {
      Alert.alert('Could not load attendance', errorText(e));
      setRows([]);
    }
  }, [pgId, date]);

  useEffect(() => { load(); }, [load]);

  const mark = (tenantId, status) => setRows((list) => list.map((t) => (t.tenantId === tenantId ? { ...t, status: t.status === status ? null : status } : t)));
  const allPresent = () => setRows((list) => list.map((t) => ({ ...t, status: t.status || 'present' })));
  const changed = (rows || []).filter((t) => (t.status || null) !== (saved[t.tenantId] || null));

  const save = async () => {
    setSaving(true);
    try {
      await pgApi.saveAttendance(pgId, date, changed.map((t) => ({ tenantId: t.tenantId, status: t.status })));
      setSaved(Object.fromEntries(rows.map((t) => [t.tenantId, t.status])));
      Alert.alert('Saved', `Attendance for ${dayLabelLong(date)} is saved.`);
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const goTo = (next) => {
    if (changed.length) {
      Alert.alert('Unsaved changes', 'Leave this day without saving?', [
        { text: 'Stay', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: () => setDate(next) },
      ]);
    } else setDate(next);
  };

  const counts = Object.fromEntries(MARKS.map((m) => [m.value, (rows || []).filter((t) => t.status === m.value).length]));

  return (
    <Screen title="Attendance" onBack={() => navigation.goBack()}>
      <View className="px-4 pt-3 pb-1 bg-white border-b border-slate-200">
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <TouchableOpacity onPress={() => goTo(shiftDay(date, -1))} className="w-11 h-11 rounded-xl bg-slate-100 items-center justify-center mb-3">
            <Ionicons name="chevron-back" size={20} color={NAVY} />
          </TouchableOpacity>
          <View className="flex-1"><DateField value={date} onChange={goTo} maxDate={todayStr()} className="mb-3" /></View>
          <TouchableOpacity onPress={() => goTo(shiftDay(date, 1))} disabled={date >= todayStr()} className="w-11 h-11 rounded-xl bg-slate-100 items-center justify-center mb-3">
            <Ionicons name="chevron-forward" size={20} color={date >= todayStr() ? '#CBD5E1' : NAVY} />
          </TouchableOpacity>
        </View>
        {rows?.length ? (
          <View className="flex-row items-center justify-between pb-2">
            <Text className="text-xs text-slate-500">{`${counts.present} present · ${counts.absent} absent · ${counts.leave} on leave · ${rows.length - counts.present - counts.absent - counts.leave} not marked`}</Text>
            <TouchableOpacity onPress={allPresent}><Text style={{ color: NAVY }} className="text-xs font-bold">Mark rest present</Text></TouchableOpacity>
          </View>
        ) : null}
      </View>

      {!rows ? <Loading /> : (
        <FlatList
          data={rows}
          keyExtractor={(t) => t.tenantId}
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          ListEmptyComponent={<Empty icon="people-outline" title="No tenants on this day" body="Tenants show here from their joining date." />}
          renderItem={({ item: t }) => (
            <Card className="mb-2.5 py-3">
              <View className="flex-row items-center">
                <Avatar name={t.name} photo={t.photo} size={38} />
                <View className="flex-1 ml-3">
                  <Text className="text-[15px] font-bold text-slate-800" numberOfLines={1}>{t.name}</Text>
                  <Text className="text-xs text-slate-500">{`Room ${t.roomNo || '-'} · Bed ${t.bedLabel || '-'}`}{t.byTenant && t.status === saved[t.tenantId] ? <Text style={{ color: NAVY }} className="font-bold">{'  · marked by tenant'}</Text> : null}</Text>
                </View>
              </View>
              <View className="flex-row mt-2.5" style={{ gap: 8 }}>
                {MARKS.map((m) => {
                  const on = t.status === m.value;
                  return (
                    <TouchableOpacity
                      key={m.value}
                      onPress={() => mark(t.tenantId, m.value)}
                      activeOpacity={0.8}
                      className="flex-1 py-2 rounded-lg items-center flex-row justify-center"
                      style={{ backgroundColor: on ? m.bg : '#F8FAFC', borderWidth: 1, borderColor: on ? m.color : '#E2E8F0' }}
                    >
                      {on ? <Ionicons name="checkmark" size={15} color={m.color} style={{ marginRight: 3 }} /> : null}
                      <Text style={{ color: on ? m.color : '#64748B' }} className="text-[13px] font-bold">{m.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>
          )}
        />
      )}

      {rows?.length ? (
        <BottomBar>
          <Button title={changed.length ? `Save Attendance (${changed.length})` : 'Saved'} onPress={save} loading={saving} disabled={!changed.length} />
        </BottomBar>
      ) : null}
    </Screen>
  );
}
