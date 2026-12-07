import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, errorText, inr } from './pgApi';
import { Screen, Loading, Card, Button, Empty, Sheet, Field, Label, Chips, SelectField, CallButtons, phoneLabel, NAVY, NAVY_LIGHT, GREEN, AMBER } from './components';

const SHARING = [1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n}` }));

// Grey: a tenant. Amber: a guest staying (Visitors). Green: vacant.
const BedIcon = ({ taken, guest }) => (
  <MaterialCommunityIcons name={taken || guest ? 'bed' : 'bed-empty'} size={24} color={taken ? '#94A3B8' : guest ? AMBER : GREEN} />
);

// Room sheet: who is in each bed, and the room's own details.
const RoomSheet = ({ room, floors, onClose, onChanged, pgId, navigation }) => {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  if (!room) return null;

  const startEdit = () => {
    setForm({ roomNo: room.roomNo, sharing: room.sharing, rent: String(room.rent || ''), floorId: room.floorId });
    setEditing(true);
  };
  const save = async () => {
    setSaving(true);
    try {
      await pgApi.updateRoom(pgId, room.id, { roomNo: form.roomNo, sharing: form.sharing, rent: Number(form.rent || 0), floorId: form.floorId });
      setEditing(false);
      onClose();
      onChanged();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };
  const remove = () => Alert.alert(`Delete room ${room.roomNo}?`, 'Its beds are removed too. Rooms with tenants cannot be deleted.', [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await pgApi.deleteRoom(pgId, room.id);
          onClose();
          onChanged();
        } catch (e) {
          Alert.alert('Could not delete', errorText(e));
        }
      },
    },
  ]);
  const close = () => { setEditing(false); onClose(); };

  return (
    <Sheet visible={!!room} onClose={close} title={`Room ${room.roomNo}`}>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        {editing ? (
          <>
            <Field label="Room number" required value={form.roomNo} onChangeText={(roomNo) => setForm({ ...form, roomNo })} maxLength={20} />
            <Label>Sharing</Label>
            <Chips options={SHARING} value={form.sharing} onChange={(sharing) => setForm({ ...form, sharing })} className="mb-1" />
            <Text className="text-xs text-slate-400 mb-4">Fewer beds is only possible while enough beds are empty.</Text>
            <Field label="Rent per bed / month" value={form.rent} onChangeText={(rent) => setForm({ ...form, rent: rent.replace(/[^\d]/g, '') })} keyboardType="number-pad" />
            <SelectField label="Floor" value={form.floorId} options={floors.map((f) => ({ value: f.id, label: f.name }))} onChange={(floorId) => setForm({ ...form, floorId })} />
            <Button title="Save room" onPress={save} loading={saving} />
            <Button title="Cancel" variant="outline" onPress={() => setEditing(false)} className="mt-2.5" />
          </>
        ) : (
          <>
            <Text className="text-sm text-slate-500 mb-3">{`${room.sharing} sharing · ${inr(room.rent)} per bed`}</Text>
            {room.beds.map((b) => (
              <TouchableOpacity
                key={b.id}
                onPress={() => {
                  close();
                  if (b.tenant) navigation.navigate('PgTenantDetail', { pgId, tenantId: b.tenant.id });
                  else if (b.guest) navigation.navigate('PgVisitors', { pgId });
                  else navigation.navigate('PgTenantForm', { pgId, bedId: b.id });
                }}
                className="flex-row items-center bg-slate-50 rounded-xl px-3 py-3 mb-2"
              >
                <BedIcon taken={!!b.tenant} guest={!b.tenant && !!b.guest} />
                <Text className="text-[15px] font-bold text-slate-800 ml-3 w-14">{`Bed ${b.label}`}</Text>
                <View className="flex-1">
                  <Text className={`text-[14px] ${b.tenant ? 'text-slate-800 font-semibold' : b.guest ? 'font-semibold' : 'text-green-700'}`} style={!b.tenant && b.guest ? { color: AMBER } : undefined} numberOfLines={1}>
                    {b.tenant ? `${b.tenant.name}${b.tenant.status === 'notice' ? ' (on notice)' : ''}` : b.guest ? `Guest: ${b.guest.guestName}` : 'Vacant: add tenant'}
                  </Text>
                  {!b.tenant && b.guest ? <Text className="text-xs text-slate-500">Staying till marked out in Visitors</Text> : null}
                  {b.tenant?.phone ? <Text className="text-xs text-slate-500">{phoneLabel(b.tenant.phone)}</Text> : null}
                </View>
                {b.tenant ? <CallButtons phone={b.tenant.phone} size={32} style={{ marginHorizontal: 8 }} /> : null}
                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </TouchableOpacity>
            ))}
            <View className="flex-row mt-3" style={{ gap: 10 }}>
              <View className="flex-1"><Button title="Edit room" icon="create-outline" variant="outline" onPress={startEdit} /></View>
              <View className="flex-1"><Button title="Delete" icon="trash-outline" variant="danger" onPress={remove} /></View>
            </View>
          </>
        )}
      </ScrollView>
    </Sheet>
  );
};

export default function PgRoomsScreen({ navigation, route }) {
  const { pgId } = route.params;
  const [floors, setFloors] = useState(null);
  const [active, setActive] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [room, setRoom] = useState(null);
  const [adding, setAdding] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await pgApi.floors(pgId);
      setFloors(data);
      setActive((i) => Math.min(i, Math.max(0, data.length - 1)));
    } catch (e) {
      Alert.alert('Could not load rooms', errorText(e));
      setFloors((f) => f || []);
    } finally {
      setRefreshing(false);
    }
  }, [pgId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const floor = floors?.[active];

  const addFloor = async () => {
    try {
      await pgApi.addFloor(pgId);
      await load();
      setActive(floors.length);
    } catch (e) {
      Alert.alert('Could not add floor', errorText(e));
    }
  };

  const floorMenu = () => {
    if (!floor) return;
    Alert.alert(floor.name, undefined, [
      {
        text: 'Delete floor', style: 'destructive', onPress: () => Alert.alert(`Delete ${floor.name}?`, 'All its rooms and beds are removed. Floors with tenants cannot be deleted.', [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete', style: 'destructive', onPress: async () => {
              try {
                await pgApi.deleteFloor(pgId, floor.id);
                load();
              } catch (e) {
                Alert.alert('Could not delete', errorText(e));
              }
            },
          },
        ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const openAdd = () => {
    const nums = (floor?.rooms || []).map((r) => parseInt(r.roomNo, 10)).filter((n) => Number.isFinite(n));
    const next = nums.length ? Math.max(...nums) + 1 : (floor?.number || 0) * 100 + 1;
    const last = floor?.rooms?.[floor.rooms.length - 1];
    setAdding({ roomNo: String(next).padStart(3, '0'), sharing: last?.sharing || 2, rent: last?.rent ? String(last.rent) : '' });
  };

  const saveRoom = async () => {
    setSaving(true);
    try {
      await pgApi.addRoom(pgId, { floorId: floor.id, roomNo: adding.roomNo, sharing: adding.sharing, rent: Number(adding.rent || 0) });
      setAdding(null);
      load();
    } catch (e) {
      Alert.alert('Could not add room', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  if (!floors) {
    return <Screen title="Floors & Rooms" onBack={() => navigation.goBack()}><Loading /></Screen>;
  }

  if (!floors.length) {
    return (
      <Screen title="Floors & Rooms" onBack={() => navigation.goBack()}>
        <Empty icon="business-outline" title="No floors yet" body="Set up your floors and rooms to start." action={<Button title="Set up floors & rooms" onPress={() => navigation.replace('PgSetup', { pgId })} />} />
      </Screen>
    );
  }

  const beds = floor.rooms.reduce((n, r) => n + r.beds.length, 0);
  const vacant = floor.rooms.reduce((n, r) => n + r.beds.filter((b) => !b.tenant).length, 0);

  return (
    <Screen
      title="Floors & Rooms"
      onBack={() => navigation.goBack()}
      right={<TouchableOpacity onPress={addFloor} hitSlop={10} className="flex-row items-center"><Ionicons name="add" size={20} color={NAVY} /><Text style={{ color: NAVY }} className="font-semibold text-[13px]">Floor</Text></TouchableOpacity>}
    >
      <View style={{ backgroundColor: NAVY_LIGHT, borderBottomWidth: 1, borderBottomColor: '#DCE4F5' }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10, gap: 8 }}>
          {floors.map((f, i) => (
            <TouchableOpacity
              key={f.id}
              onPress={() => setActive(i)}
              onLongPress={() => { setActive(i); floorMenu(); }}
              className="px-4 py-2 rounded-xl"
              style={i === active
                ? { backgroundColor: '#FFFFFF', shadowColor: NAVY, shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 }
                : { backgroundColor: 'transparent' }}
            >
              <Text style={{ color: i === active ? NAVY : '#64748B' }} className="text-[14px] font-bold">{f.name.replace(/ Floor$/, '')}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
        <View className="flex-row items-start justify-between mb-3">
          <View>
            <Text className="text-lg font-extrabold text-slate-800">{floor.name}</Text>
            <Text className="text-[13px] text-slate-500">{`${floor.rooms.length} Rooms · ${beds} Beds · ${vacant} vacant`}</Text>
          </View>
          <TouchableOpacity onPress={floorMenu} hitSlop={10} className="p-1"><Ionicons name="ellipsis-vertical" size={20} color="#64748B" /></TouchableOpacity>
        </View>

        {floor.rooms.map((r) => (
          <Card key={r.id} onPress={() => setRoom({ ...r, floorId: floor.id })} className="mb-2.5 flex-row items-center">
            <View className="flex-1">
              <Text className="text-[16px] font-bold text-slate-800">{`Room ${r.roomNo}`}</Text>
              <Text className="text-[13px] text-slate-500 mt-0.5">{`${r.sharing} Sharing · ${inr(r.rent)}`}</Text>
            </View>
            <View className="flex-row flex-wrap justify-end mr-2" style={{ gap: 4, maxWidth: 150 }}>
              {r.beds.map((b) => <BedIcon key={b.id} taken={!!b.tenant} guest={!b.tenant && !!b.guest} />)}
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </Card>
        ))}
        {!floor.rooms.length ? <Text className="text-sm text-slate-500 text-center py-6">No rooms on this floor yet.</Text> : null}

        <Button title="Add Room" icon="add" onPress={openAdd} className="mt-2" />
        <View className="flex-row items-center justify-center mt-4" style={{ gap: 16 }}>
          <View className="flex-row items-center"><BedIcon /><Text className="text-xs text-slate-500 ml-1">Vacant</Text></View>
          <View className="flex-row items-center"><BedIcon taken /><Text className="text-xs text-slate-500 ml-1">Occupied</Text></View>
        </View>
      </ScrollView>

      <RoomSheet room={room} floors={floors} onClose={() => setRoom(null)} onChanged={load} pgId={pgId} navigation={navigation} />

      <Sheet visible={!!adding} onClose={() => setAdding(null)} title={`Add room to ${floor.name}`}>
        {adding ? (
          <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
            <Field label="Room number" required value={adding.roomNo} onChangeText={(roomNo) => setAdding({ ...adding, roomNo })} maxLength={20} />
            <Label>Sharing</Label>
            <Chips options={SHARING} value={adding.sharing} onChange={(sharing) => setAdding({ ...adding, sharing })} className="mb-4" />
            <Field label="Rent per bed / month" value={adding.rent} onChangeText={(rent) => setAdding({ ...adding, rent: rent.replace(/[^\d]/g, '') })} keyboardType="number-pad" placeholder="e.g. 6000" />
            <Button title="Add room" onPress={saveRoom} loading={saving} disabled={!adding.roomNo.trim()} />
          </ScrollView>
        ) : null}
      </Sheet>
    </Screen>
  );
}
