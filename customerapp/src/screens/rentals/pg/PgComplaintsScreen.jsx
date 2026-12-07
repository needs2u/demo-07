import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Alert, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, errorText, dayLabel } from './pgApi';
import { Screen, Loading, Card, Button, BottomBar, Segments, StatusPill, Empty, Sheet, Field, SelectField, NAVY, NAVY_LIGHT } from './components';

const NEXT = { open: 'in_progress', in_progress: 'resolved' };
const NEXT_LABEL = { open: 'Start work', in_progress: 'Mark resolved' };

// Maintenance complaints of a PG. Tenants will raise their own from the
// tenant side; for now the owner logs them.
export default function PgComplaintsScreen({ navigation, route }) {
  const { pgId } = route.params;
  const [tab, setTab] = useState('active');
  const [list, setList] = useState(null);
  const [tenants, setTenants] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setList(await pgApi.complaints(pgId, tab));
    } catch (e) {
      Alert.alert('Could not load complaints', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [pgId, tab]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { pgApi.tenants(pgId).then(setTenants).catch(() => {}); }, [pgId]);

  const save = async () => {
    if (!form.title.trim()) return Alert.alert('Problem', 'Please say what the problem is.');
    setSaving(true);
    try {
      await pgApi.addComplaint(pgId, form);
      setForm(null);
      load();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const advance = async (c) => {
    try {
      await pgApi.updateComplaint(pgId, c.id, { status: NEXT[c.status] });
      load();
    } catch (e) {
      Alert.alert('Could not update', errorText(e));
    }
  };

  const menu = (c) => Alert.alert(c.title, undefined, [
    ...(c.status === 'resolved' ? [{ text: 'Reopen', onPress: async () => { try { await pgApi.updateComplaint(pgId, c.id, { status: 'open' }); load(); } catch (e) { Alert.alert('Could not update', errorText(e)); } } }] : []),
    { text: 'Delete', style: 'destructive', onPress: async () => { try { await pgApi.deleteComplaint(pgId, c.id); load(); } catch (e) { Alert.alert('Could not delete', errorText(e)); } } },
    { text: 'Cancel', style: 'cancel' },
  ]);

  return (
    <Screen title="Complaints" onBack={() => navigation.goBack()}>
      <View className="px-4 py-3 bg-white border-b border-slate-200">
        <Segments options={[{ value: 'active', label: 'Open' }, { value: 'resolved', label: 'Resolved' }, { value: 'all', label: 'All' }]} value={tab} onChange={(v) => { setList(null); setTab(v); }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
        {!list ? <Loading /> : list.length ? list.map((c) => (
          <Card key={c.id} className="mb-2.5" onPress={() => menu(c)}>
            <View className="flex-row items-start">
              <View style={{ backgroundColor: NAVY_LIGHT }} className="w-10 h-10 rounded-xl items-center justify-center">
                <Ionicons name="construct-outline" size={20} color={NAVY} />
              </View>
              <View className="flex-1 ml-3">
                <Text className="text-[15px] font-bold text-slate-800">{c.title}</Text>
                <Text className="text-xs text-slate-500 mt-0.5">{[c.roomNo ? `Room ${c.roomNo}` : null, c.tenant?.name, dayLabel(c.createdAt)].filter(Boolean).join(' · ')}</Text>
                {c.description ? <Text className="text-[13px] text-slate-600 mt-1.5">{c.description}</Text> : null}
              </View>
              <StatusPill status={c.status} />
            </View>
            {NEXT[c.status] ? <Button title={NEXT_LABEL[c.status]} variant={c.status === 'open' ? 'outline' : 'success'} onPress={() => advance(c)} className="mt-3 py-2.5" /> : null}
          </Card>
        )) : <Empty icon="happy-outline" title={tab === 'resolved' ? 'Nothing resolved yet' : 'No open complaints'} />}
      </ScrollView>

      <BottomBar><Button title="Raise Complaint" icon="add-circle-outline" onPress={() => setForm({ title: '', description: '', tenantId: null, roomNo: '' })} /></BottomBar>

      <Sheet visible={!!form} onClose={() => setForm(null)} title="Raise complaint">
        {form ? (
          <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
            <Field label="Problem" required value={form.title} onChangeText={(title) => setForm({ ...form, title })} placeholder="e.g. AC not working" maxLength={120} />
            <Field label="Details" value={form.description} onChangeText={(description) => setForm({ ...form, description })} placeholder="Optional" multiline maxLength={1000} inputStyle={{ minHeight: 70, textAlignVertical: 'top' }} />
            <SelectField
              label="Tenant (optional)"
              value={form.tenantId}
              options={[{ value: null, label: 'No tenant' }, ...tenants.map((t) => ({ value: t.id, label: t.name, sub: `Room ${t.roomNo} · Bed ${t.bedLabel}` }))]}
              onChange={(tenantId) => setForm({ ...form, tenantId })}
              placeholder="Choose a tenant"
            />
            {!form.tenantId ? <Field label="Room (optional)" value={form.roomNo} onChangeText={(roomNo) => setForm({ ...form, roomNo })} placeholder="e.g. 101 or Kitchen" maxLength={20} /> : null}
            <Button title="Save complaint" onPress={save} loading={saving} />
          </ScrollView>
        ) : null}
      </Sheet>
    </Screen>
  );
}
