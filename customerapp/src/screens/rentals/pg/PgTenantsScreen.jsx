import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, TextInput, TouchableOpacity, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, errorText, inr, dayLabel } from './pgApi';
import { Screen, Loading, Card, Empty, Segments, StatusPill, Avatar, Button, BottomBar, CallButtons, phoneLabel, NAVY, RED } from './components';

export default function PgTenantsScreen({ navigation, route }) {
  const { pgId } = route.params;
  const [tab, setTab] = useState('current');
  const [q, setQ] = useState('');
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setList(await pgApi.tenants(pgId, { status: tab, q: q.trim() || undefined }));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [pgId, tab, q]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  // Search as you type, a moment after typing stops.
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen title="Tenants" onBack={() => navigation.goBack()}>
      <View className="px-4 pt-3 pb-2 bg-white border-b border-slate-200">
        <Segments options={[{ value: 'current', label: 'Staying' }, { value: 'exited', label: 'Left' }]} value={tab} onChange={(v) => { setList(null); setTab(v); }} />
        <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-xl px-3 mt-2.5">
          <Ionicons name="search" size={18} color="#94A3B8" />
          <TextInput value={q} onChangeText={setQ} placeholder="Search name, mobile or room" placeholderTextColor="#94A3B8" className="flex-1 py-2.5 px-2 text-[14px] text-slate-800" />
          {q ? <TouchableOpacity onPress={() => setQ('')}><Ionicons name="close-circle" size={18} color="#94A3B8" /></TouchableOpacity> : null}
        </View>
      </View>

      {!list ? (error ? <Empty icon="cloud-offline-outline" title="Could not load tenants" body={error} action={<Button title="Try again" onPress={load} />} /> : <Loading />) : (
        <FlatList
          data={list}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}
          ListEmptyComponent={<Empty icon="people-outline" title={q ? 'No match' : tab === 'current' ? 'No tenants yet' : 'No one has left yet'} body={tab === 'current' && !q ? 'Add your first tenant to a vacant bed.' : undefined} />}
          renderItem={({ item: t }) => (
            <Card onPress={() => navigation.navigate('PgTenantDetail', { pgId, tenantId: t.id })} className="mb-2.5 flex-row items-center">
              <Avatar name={t.name} photo={t.photo} />
              <View className="flex-1 ml-3">
                <Text className="text-[15px] font-bold text-slate-800" numberOfLines={1}>{t.name}</Text>
                <Text className="text-xs text-slate-500 mt-0.5">{`Room ${t.roomNo || '-'} · Bed ${t.bedLabel || '-'}`}</Text>
                <View className="flex-row items-center mt-0.5">
                  <Ionicons name="call-outline" size={11} color="#64748B" />
                  <Text className="text-xs text-slate-600 font-semibold ml-1">{phoneLabel(t.phone)}</Text>
                </View>
                <Text className="text-xs text-slate-400 mt-0.5">{t.status === 'exited' ? `Left ${dayLabel(t.exitDate)}` : t.status === 'notice' ? `Leaving ${dayLabel(t.lastDay)}` : `Joined ${dayLabel(t.joinDate)}`}</Text>
              </View>
              <View className="items-end">
                <StatusPill status={t.status} />
                {t.balance > 0 ? <Text style={{ color: RED }} className="text-xs font-bold mt-1.5">{`${inr(t.balance)} due`}</Text> : null}
              </View>
              <CallButtons phone={t.phone} style={{ marginLeft: 10 }} />
            </Card>
          )}
        />
      )}

      {tab === 'current' ? (
        <BottomBar><Button title="Add Tenant" icon="person-add-outline" onPress={() => navigation.navigate('PgTenantForm', { pgId })} /></BottomBar>
      ) : null}
    </Screen>
  );
}
