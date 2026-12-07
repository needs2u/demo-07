import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pgApi, errorText } from './pgApi';
import { Screen, Card, SectionTitle, Button, BottomBar, Label, Chips, NAVY, NAVY_LIGHT, RED } from './components';

const FLOOR_NAMES = ['Ground', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
const floorName = (n) => (FLOOR_NAMES[n] ? `${FLOOR_NAMES[n]} Floor` : `Floor ${n}`);
const SHARING = [1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n}` }));
// Ground floor 001, 002 …; first floor 101, 102 …
const roomNoFor = (floor, i) => String(floor * 100 + i).padStart(3, '0');

const Counter = ({ value, onChange, min = 0, max = 99 }) => (
  <View className="flex-row items-center">
    <TouchableOpacity onPress={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="w-10 h-10 rounded-xl items-center justify-center" style={{ backgroundColor: value <= min ? '#F1F5F9' : NAVY_LIGHT }}>
      <Ionicons name="remove" size={20} color={value <= min ? '#CBD5E1' : NAVY} />
    </TouchableOpacity>
    <Text className="text-lg font-bold text-slate-800 mx-4 min-w-[28px] text-center">{value}</Text>
    <TouchableOpacity onPress={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="w-10 h-10 rounded-xl items-center justify-center" style={{ backgroundColor: value >= max ? '#F1F5F9' : NAVY_LIGHT }}>
      <Ionicons name="add" size={20} color={value >= max ? '#CBD5E1' : NAVY} />
    </TouchableOpacity>
  </View>
);

// First-time setup: how many floors, and the rooms on each (sharing and rent).
export default function PgSetupScreen({ navigation, route }) {
  const { pgId } = route.params;
  const [floors, setFloors] = useState([{ rooms: [] }]);
  const [active, setActive] = useState(0);
  const [batch, setBatch] = useState({ count: 3, sharing: 2, rent: '' });
  const [saving, setSaving] = useState(false);

  const setFloorCount = (n) => {
    setFloors((prev) => (n > prev.length ? [...prev, ...Array.from({ length: n - prev.length }, () => ({ rooms: [] }))] : prev.slice(0, n)));
    if (active >= n) setActive(n - 1);
  };

  const updateRooms = (floorIndex, fn) => setFloors((prev) => prev.map((f, i) => (i === floorIndex ? { ...f, rooms: fn(f.rooms) } : f)));

  const addBatch = () => {
    const rent = Number(batch.rent || 0);
    if (!batch.count) return;
    updateRooms(active, (rooms) => {
      const used = new Set(rooms.map((r) => r.roomNo));
      const added = [];
      for (let i = 1; added.length < batch.count && i < 1000; i += 1) {
        const roomNo = roomNoFor(active, i);
        if (!used.has(roomNo)) added.push({ key: `${Date.now()}-${i}`, roomNo, sharing: batch.sharing, rent: rent ? String(rent) : '' });
      }
      return [...rooms, ...added];
    });
  };

  const totals = useMemo(() => {
    const all = floors.flatMap((f) => f.rooms);
    const bySharing = {};
    for (const r of all) bySharing[r.sharing] = (bySharing[r.sharing] || 0) + 1;
    return { rooms: all.length, beds: all.reduce((n, r) => n + r.sharing, 0), bySharing };
  }, [floors]);

  const save = async () => {
    const all = floors.flatMap((f) => f.rooms);
    const names = all.map((r) => r.roomNo.trim().toLowerCase());
    if (names.some((n) => !n)) return Alert.alert('Room number missing', 'Every room needs a number.');
    const dup = names.find((n, i) => names.indexOf(n) !== i);
    if (dup) return Alert.alert('Same room number twice', `Room ${dup} is entered more than once.`);
    setSaving(true);
    try {
      await pgApi.setup(pgId, floors.map((f, i) => ({ name: floorName(i), rooms: f.rooms.map((r) => ({ roomNo: r.roomNo.trim(), sharing: r.sharing, rent: Number(r.rent || 0) })) })));
      Alert.alert('Your PG is set up', `${totals.rooms} rooms and ${totals.beds} beds added. You can now add tenants.`);
      navigation.replace('PgRooms', { pgId });
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const rooms = floors[active]?.rooms || [];

  return (
    <Screen title="Set up floors & rooms" onBack={() => navigation.goBack()}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Card className="flex-row items-center justify-between">
            <View>
              <Text className="text-[15px] font-bold text-slate-800">Number of floors</Text>
              <Text className="text-xs text-slate-500 mt-0.5">Including the ground floor</Text>
            </View>
            <Counter value={floors.length} onChange={setFloorCount} min={1} max={30} />
          </Card>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-4" contentContainerStyle={{ gap: 8 }}>
            {floors.map((f, i) => (
              <TouchableOpacity key={i} onPress={() => setActive(i)} className="px-4 py-2.5 rounded-xl" style={{ backgroundColor: i === active ? NAVY : '#FFFFFF', borderWidth: 1, borderColor: i === active ? NAVY : '#E2E8F0' }}>
                <Text style={{ color: i === active ? '#FFFFFF' : '#334155' }} className="text-[13px] font-bold">{`${FLOOR_NAMES[i] || `Floor ${i}`} (${f.rooms.length})`}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Card className="mt-3">
            <Text className="text-[15px] font-bold text-slate-800 mb-3">{`Add rooms to ${floorName(active)}`}</Text>
            <View className="flex-row items-center justify-between mb-3">
              <Label>How many rooms</Label>
              <Counter value={batch.count} onChange={(count) => setBatch({ ...batch, count })} min={1} max={50} />
            </View>
            <Label>Sharing (beds in each room)</Label>
            <Chips options={SHARING} value={batch.sharing} onChange={(sharing) => setBatch({ ...batch, sharing })} className="mb-3" />
            <Label>Rent per bed / month</Label>
            <TextInput
              value={batch.rent}
              onChangeText={(rent) => setBatch({ ...batch, rent: rent.replace(/[^\d]/g, '') })}
              keyboardType="number-pad"
              placeholder="e.g. 6000"
              placeholderTextColor="#94A3B8"
              className="bg-white border border-slate-200 rounded-xl px-3.5 py-3 text-[15px] text-slate-800 mb-3"
            />
            <Button title={`Add ${batch.count} room${batch.count === 1 ? '' : 's'}`} icon="add-circle-outline" variant="outline" onPress={addBatch} />
          </Card>

          <SectionTitle>{`${floorName(active)}: ${rooms.length} room${rooms.length === 1 ? '' : 's'}`}</SectionTitle>
          {rooms.length ? rooms.map((r) => (
            <Card key={r.key} className="mb-2.5 py-3">
              <View className="flex-row items-center" style={{ gap: 10 }}>
                <View style={{ width: 82 }}>
                  <Text className="text-[11px] text-slate-500 mb-1">Room no.</Text>
                  <TextInput
                    value={r.roomNo}
                    onChangeText={(roomNo) => updateRooms(active, (list) => list.map((x) => (x.key === r.key ? { ...x, roomNo } : x)))}
                    maxLength={20}
                    className="border border-slate-200 rounded-lg px-2.5 py-2 text-[15px] font-bold text-slate-800"
                  />
                </View>
                <View style={{ width: 92 }}>
                  <Text className="text-[11px] text-slate-500 mb-1">Rent / bed</Text>
                  <TextInput
                    value={r.rent}
                    onChangeText={(rent) => updateRooms(active, (list) => list.map((x) => (x.key === r.key ? { ...x, rent: rent.replace(/[^\d]/g, '') } : x)))}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                    className="border border-slate-200 rounded-lg px-2.5 py-2 text-[15px] text-slate-800"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] text-slate-500 mb-1">Sharing</Text>
                  <View className="flex-row items-center">
                    <TouchableOpacity onPress={() => updateRooms(active, (list) => list.map((x) => (x.key === r.key ? { ...x, sharing: Math.max(1, x.sharing - 1) } : x)))} hitSlop={6}>
                      <Ionicons name="remove-circle-outline" size={24} color={NAVY} />
                    </TouchableOpacity>
                    <Text className="text-[15px] font-bold text-slate-800 mx-2">{r.sharing}</Text>
                    <TouchableOpacity onPress={() => updateRooms(active, (list) => list.map((x) => (x.key === r.key ? { ...x, sharing: Math.min(6, x.sharing + 1) } : x)))} hitSlop={6}>
                      <Ionicons name="add-circle-outline" size={24} color={NAVY} />
                    </TouchableOpacity>
                  </View>
                </View>
                <TouchableOpacity onPress={() => updateRooms(active, (list) => list.filter((x) => x.key !== r.key))} hitSlop={8}>
                  <Ionicons name="trash-outline" size={20} color={RED} />
                </TouchableOpacity>
              </View>
            </Card>
          )) : (
            <Text className="text-sm text-slate-500 text-center py-4">No rooms on this floor yet. Add them above.</Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomBar>
        <Text className="text-xs text-slate-500 mb-2 text-center">
          {totals.rooms
            ? `${totals.rooms} rooms · ${totals.beds} beds · ${Object.entries(totals.bySharing).map(([s, n]) => `${n}×${s}-sharing`).join(', ')}`
            : 'Add at least one room'}
        </Text>
        <Button title="Save PG setup" onPress={save} loading={saving} disabled={!totals.rooms} />
      </BottomBar>
    </Screen>
  );
}
