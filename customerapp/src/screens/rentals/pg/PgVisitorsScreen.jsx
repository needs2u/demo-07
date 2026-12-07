import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, errorText, todayStr, shiftDay, timeLabel, dayLabel } from './pgApi';
import { Screen, Loading, Card, Button, BottomBar, Empty, Sheet, Field, SelectField, DateField, SectionTitle, NAVY, NAVY_LIGHT, GREEN, AMBER, RED } from './components';

const bedText = (v) => (v.bed ? `Room ${v.bed.room.roomNo} · Bed ${v.bed.label}` : null);

// Guests coming in and going out. Time in is when they are added. A guest
// staying over can be given a vacant bed; it is theirs till they are marked
// out (or moved / freed here), and shows as a guest bed in Floors & Rooms.
export default function PgVisitorsScreen({ navigation, route }) {
  const { pgId } = route.params;
  const [date, setDate] = useState(todayStr());
  const [data, setData] = useState(null);
  const [tenants, setTenants] = useState([]);
  const [freeBeds, setFreeBeds] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [bedFor, setBedFor] = useState(null); // a visitor being given / moved to a bed
  const [busy, setBusy] = useState(null);

  // Vacant beds with no guest in them.
  const loadBeds = useCallback(() => pgApi.vacantBeds(pgId).then((beds) => setFreeBeds(beds.filter((b) => !b.guest))).catch(() => {}), [pgId]);

  const load = useCallback(async () => {
    try {
      setData(await pgApi.visitors(pgId, date));
    } catch (e) {
      Alert.alert('Could not load visitors', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [pgId, date]);

  useFocusEffect(useCallback(() => { load(); loadBeds(); }, [load, loadBeds]));
  useEffect(() => { pgApi.tenants(pgId).then(setTenants).catch(() => {}); }, [pgId]);

  const refresh = () => { load(); loadBeds(); };

  const save = async () => {
    if (!form.guestName.trim()) return Alert.alert('Guest name', "Please enter the guest's name.");
    setSaving(true);
    try {
      await pgApi.addVisitor(pgId, form);
      setForm(null);
      if (date !== todayStr()) setDate(todayStr());
      else load();
      loadBeds();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const markOut = (v) => {
    const go = async () => {
      setBusy(v.id);
      try {
        await pgApi.visitorOut(pgId, v.id);
        refresh();
      } catch (e) {
        Alert.alert('Could not update', errorText(e));
      } finally {
        setBusy(null);
      }
    };
    if (!v.bed) return go();
    Alert.alert(`Mark ${v.guestName} out?`, `${bedText(v)} becomes vacant again.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Mark out', onPress: go }]);
  };

  const setBed = async (v, bedId) => {
    setBusy(v.id);
    try {
      await pgApi.visitorBed(pgId, v.id, bedId);
      setBedFor(null);
      refresh();
    } catch (e) {
      Alert.alert('Could not update the bed', errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const freeBed = (v) => Alert.alert(`Free ${bedText(v)}?`, `${v.guestName} stays checked in, without a bed.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Free bed', style: 'destructive', onPress: () => setBed(v, null) },
  ]);

  const remove = (v) => Alert.alert(`Delete ${v.guestName}'s visit?`, v.bed && !v.outTime ? `${bedText(v)} becomes vacant again.` : undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { try { await pgApi.deleteVisitor(pgId, v.id); refresh(); } catch (e) { Alert.alert('Could not delete', errorText(e)); } } },
  ]);

  const changeDate = (d) => { setData(null); setDate(d); };
  const staying = data?.staying || [];

  const bedOptions = [
    { value: null, label: 'No bed (day visit)' },
    ...freeBeds.map((b) => ({ value: b.id, label: `Room ${b.roomNo} · Bed ${b.label}`, sub: [b.floorName, b.sharing ? `${b.sharing} sharing` : null].filter(Boolean).join(' · ') })),
  ];

  return (
    <Screen title="Visitor Management" onBack={() => navigation.goBack()}>
      <View className="px-4 pt-3 bg-white border-b border-slate-200">
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <TouchableOpacity onPress={() => changeDate(shiftDay(date, -1))} className="w-11 h-11 rounded-xl bg-slate-100 items-center justify-center mb-3"><Ionicons name="chevron-back" size={20} color={NAVY} /></TouchableOpacity>
          <View className="flex-1"><DateField value={date} onChange={changeDate} maxDate={todayStr()} className="mb-3" /></View>
          <TouchableOpacity onPress={() => changeDate(shiftDay(date, 1))} disabled={date >= todayStr()} className="w-11 h-11 rounded-xl bg-slate-100 items-center justify-center mb-3"><Ionicons name="chevron-forward" size={20} color={date >= todayStr() ? '#CBD5E1' : NAVY} /></TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); refresh(); }} tintColor={NAVY} />}>
        {!data ? <Loading /> : (
          <>
            {/* Guests in beds right now, whichever day they came. */}
            <SectionTitle right={<Text className="text-xs text-slate-500">{`${freeBeds.length} bed${freeBeds.length === 1 ? '' : 's'} free`}</Text>}>
              {`Guests in beds${staying.length ? ` (${staying.length})` : ''}`}
            </SectionTitle>
            {staying.length ? staying.map((v) => (
              <Card key={v.id} className="mb-2.5" style={{ borderColor: '#FDE68A' }}>
                <View className="flex-row items-center">
                  <View className="w-11 h-11 rounded-full items-center justify-center" style={{ backgroundColor: '#FEF3C7' }}>
                    <MaterialCommunityIcons name="bed" size={22} color={AMBER} />
                  </View>
                  <View className="flex-1 ml-3">
                    <Text className="text-[15px] font-bold text-slate-800">{bedText(v)}</Text>
                    <Text className="text-[13px] text-slate-600 mt-0.5">{`${v.guestName}${v.tenant?.name ? ` · visiting ${v.tenant.name}` : ''}`}</Text>
                    <Text className="text-xs text-slate-400 mt-0.5">{`Since ${dayLabel(v.inTime)}, ${timeLabel(v.inTime)}`}</Text>
                  </View>
                </View>
                <View className="flex-row mt-3" style={{ gap: 8 }}>
                  <TouchableOpacity disabled={busy === v.id} onPress={() => setBedFor(v)} className="flex-1 items-center py-2 rounded-lg" style={{ backgroundColor: NAVY_LIGHT }}>
                    <Text style={{ color: NAVY }} className="text-xs font-bold">Move bed</Text>
                  </TouchableOpacity>
                  <TouchableOpacity disabled={busy === v.id} onPress={() => freeBed(v)} className="flex-1 items-center py-2 rounded-lg" style={{ backgroundColor: '#FEF2F2' }}>
                    <Text style={{ color: RED }} className="text-xs font-bold">Free bed</Text>
                  </TouchableOpacity>
                  <TouchableOpacity disabled={busy === v.id} onPress={() => markOut(v)} className="flex-1 items-center py-2 rounded-lg" style={{ backgroundColor: '#DCFCE7' }}>
                    <Text style={{ color: GREEN }} className="text-xs font-bold">Mark out</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            )) : (
              <Text className="text-[13px] text-slate-500 mb-2">No guest is in a bed. Give a guest a vacant bed when they stay over.</Text>
            )}

            <SectionTitle>{date === todayStr() ? "Today's visitors" : `Visitors on ${dayLabel(date)}`}</SectionTitle>
            {data.visitors.length ? (
              <>
                {data.inside ? <Text className="text-xs text-slate-500 mb-2">{`${data.inside} still inside`}</Text> : null}
                {data.visitors.map((v) => (
                  <Card key={v.id} className="mb-2.5" onPress={() => remove(v)}>
                    <View className="flex-row items-start">
                      <View className="w-11 h-11 rounded-full items-center justify-center" style={{ backgroundColor: '#DCFCE7' }}>
                        <Ionicons name="person" size={22} color={GREEN} />
                      </View>
                      <View className="flex-1 ml-3">
                        <Text className="text-[15px] font-bold text-slate-800">{`Guest: ${v.guestName}`}</Text>
                        <Text className="text-[13px] text-slate-600 mt-0.5">{`Time: ${timeLabel(v.inTime)} - ${v.outTime ? timeLabel(v.outTime) : 'inside'}`}</Text>
                        <Text className="text-[13px] text-slate-500">{[v.roomNo && !v.bed && !v.bedLabel ? `Room: ${v.roomNo}` : null, v.tenant?.name ? `Visiting ${v.tenant.name}` : null, v.purpose].filter(Boolean).join(' · ')}</Text>
                        {v.bed || v.bedLabel ? (
                          <View className="flex-row items-center mt-1">
                            <MaterialCommunityIcons name="bed" size={15} color={v.outTime ? '#94A3B8' : AMBER} />
                            <Text className="text-xs ml-1" style={{ color: v.outTime ? '#94A3B8' : AMBER }}>{`${v.bed ? bedText(v) : `Room ${v.roomNo} · Bed ${v.bedLabel}`}${v.outTime ? ' (stayed)' : ''}`}</Text>
                          </View>
                        ) : null}
                        {v.guestPhone ? <Text className="text-xs text-slate-400 mt-0.5">{v.guestPhone}</Text> : null}
                      </View>
                      {!v.outTime ? (
                        <View style={{ gap: 6 }}>
                          <TouchableOpacity disabled={busy === v.id} onPress={() => markOut(v)} className="px-3 py-1.5 rounded-lg items-center" style={{ backgroundColor: NAVY_LIGHT }}>
                            <Text style={{ color: NAVY }} className="text-xs font-bold">Mark out</Text>
                          </TouchableOpacity>
                          {!v.bed ? (
                            <TouchableOpacity disabled={busy === v.id} onPress={() => setBedFor(v)} className="px-3 py-1.5 rounded-lg items-center" style={{ backgroundColor: '#FEF3C7' }}>
                              <Text style={{ color: AMBER }} className="text-xs font-bold">Give bed</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  </Card>
                ))}
                <Text className="text-xs text-slate-400 text-center mt-1">Tap a visit to delete it.</Text>
              </>
            ) : <Empty icon="walk-outline" title="No visitors" body="Add a guest when they arrive; mark them out when they leave." />}
          </>
        )}
      </ScrollView>

      <BottomBar><Button title="Add Visitor" icon="person-add-outline" onPress={() => { loadBeds(); setForm({ guestName: '', guestPhone: '', purpose: '', tenantId: null, bedId: null }); }} /></BottomBar>

      <Sheet visible={!!form} onClose={() => setForm(null)} title="Add visitor">
        {form ? (
          <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
            <Field label="Guest name" required value={form.guestName} onChangeText={(guestName) => setForm({ ...form, guestName })} maxLength={80} />
            <Field label="Guest mobile" value={form.guestPhone} onChangeText={(v) => setForm({ ...form, guestPhone: v.replace(/[^\d]/g, '').slice(0, 10) })} keyboardType="phone-pad" placeholder="Optional" />
            <SelectField
              label="Visiting"
              value={form.tenantId}
              options={[{ value: null, label: 'No one in particular' }, ...tenants.map((t) => ({ value: t.id, label: t.name, sub: `Room ${t.roomNo} · Bed ${t.bedLabel}` }))]}
              onChange={(tenantId) => setForm({ ...form, tenantId })}
              placeholder="Choose a tenant"
            />
            <SelectField
              label="Staying over? Give a bed"
              value={form.bedId}
              options={bedOptions}
              onChange={(bedId) => setForm({ ...form, bedId })}
              placeholder="No bed (day visit)"
            />
            {!freeBeds.length ? <Text className="text-xs text-slate-400 -mt-2 mb-3">No vacant bed right now.</Text> : null}
            <Field label="Purpose" value={form.purpose} onChangeText={(purpose) => setForm({ ...form, purpose })} placeholder="e.g. Parent visit, delivery" maxLength={120} />
            <Text className="text-xs text-slate-400 mb-3">{form.bedId ? 'Time in is now. The bed is theirs till you mark them out.' : 'Time in is now.'}</Text>
            <Button title="Add visitor" onPress={save} loading={saving} />
          </ScrollView>
        ) : null}
      </Sheet>

      <Sheet visible={!!bedFor} onClose={() => setBedFor(null)} title={bedFor ? `${bedFor.bed ? 'Move' : 'Give a bed to'} ${bedFor.guestName}` : ''}>
        <ScrollView contentContainerStyle={{ padding: 12 }}>
          {freeBeds.length ? freeBeds.map((b) => (
            <TouchableOpacity key={b.id} disabled={!!busy} onPress={() => setBed(bedFor, b.id)} className="flex-row items-center px-3 py-3.5 rounded-xl">
              <MaterialCommunityIcons name="bed-empty" size={22} color={GREEN} />
              <View className="flex-1 ml-3">
                <Text className="text-[15px] font-semibold text-slate-800">{`Room ${b.roomNo} · Bed ${b.label}`}</Text>
                <Text className="text-xs text-slate-500 mt-0.5">{[b.floorName, b.sharing ? `${b.sharing} sharing` : null].filter(Boolean).join(' · ')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )) : <Text className="text-sm text-slate-500 text-center py-6">No vacant bed right now.</Text>}
        </ScrollView>
      </Sheet>
    </Screen>
  );
}
