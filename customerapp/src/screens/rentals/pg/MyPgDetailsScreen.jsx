// The tenant's view of the whole PG: photos, details and amenities, their own
// room and room mates, and every floor with its rooms and beds. A tap on a
// room shows its details and who is on each bed; a tap on a bed (or a room
// mate) shows that bed and the person on it.
import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Linking, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { resolveImageUrl } from '../../../api/client';
import { myPgApi, errorText, monthShort, dayLabel, inr } from './pgApi';
import { Screen, Loading, Card, Avatar, InfoRow, SectionTitle, Sheet, NAVY, NAVY_LIGHT, GREEN } from './components';

const AMBER = '#B45309';

const Bed = ({ bed, onPress }) => (
  <TouchableOpacity
    onPress={onPress}
    hitSlop={4}
    className="w-9 h-9 rounded-lg items-center justify-center"
    style={{ backgroundColor: bed.mine ? NAVY : bed.occupied ? '#CBD5E1' : '#FFFFFF', borderWidth: 1.5, borderColor: bed.mine ? NAVY : bed.occupied ? '#CBD5E1' : GREEN }}
  >
    <Text className="text-[12px] font-bold" style={{ color: bed.mine ? '#FFFFFF' : bed.occupied ? '#475569' : GREEN }}>{bed.label}</Text>
  </TouchableOpacity>
);

const NoticeTag = () => (
  <View className="self-start rounded-full px-2 py-0.5 mt-1" style={{ backgroundColor: '#FEF3C7' }}>
    <Text className="text-[11px] font-bold" style={{ color: AMBER }}>On notice</Text>
  </View>
);

// Their number, with Call and WhatsApp.
const PhoneRow = ({ phone }) => {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  if (!digits) return null;
  return (
    <View className="flex-row items-center justify-between py-2">
      <Text className="text-[13px] text-slate-500">Phone</Text>
      <View className="flex-row items-center" style={{ gap: 8 }}>
        <Text className="text-[14px] font-bold text-slate-800">{`+91 ${digits.slice(0, 5)} ${digits.slice(5)}`}</Text>
        <TouchableOpacity onPress={() => Linking.openURL(`tel:+91${digits}`)} hitSlop={6} className="w-8 h-8 rounded-full items-center justify-center" style={{ backgroundColor: NAVY_LIGHT }}>
          <Ionicons name="call" size={15} color={NAVY} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => Linking.openURL(`https://wa.me/91${digits}`)} hitSlop={6} className="w-8 h-8 rounded-full items-center justify-center" style={{ backgroundColor: '#DCFCE7' }}>
          <Ionicons name="logo-whatsapp" size={16} color="#16A34A" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

// Who is on a bed, as one line: "You", a name, "Vacant" or just "Taken".
const bedWho = (bed) => (bed.mine ? 'You' : bed.tenant ? bed.tenant.name : bed.occupied ? 'Taken' : 'Vacant');

// The room sheet: its details and every bed with who is on it.
const RoomDetails = ({ room, onBed }) => (
  <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 }}>
    <InfoRow label="Floor" value={room.floorName} />
    <InfoRow label="Sharing" value={`${room.sharing} beds`} />
    {room.rent ? <InfoRow label="Rent of a bed" value={`${inr(room.rent)} / month`} /> : null}
    <InfoRow label="Vacant beds" value={String(room.beds.filter((b) => !b.occupied).length)} valueColor={GREEN} />
    <Text className="text-[13px] font-bold text-slate-800 mt-3 mb-1">Beds</Text>
    {room.beds.map((b, i) => (
      <TouchableOpacity key={b.label} onPress={() => onBed(b)} className={`flex-row items-center py-2.5 ${i ? 'border-t border-slate-100' : ''}`}>
        <Bed bed={b} onPress={() => onBed(b)} />
        <View className="flex-1 ml-3">
          <Text className="text-[14px] font-bold" style={{ color: b.occupied ? '#1E293B' : GREEN }}>{bedWho(b)}</Text>
          {b.tenant ? <Text className="text-xs text-slate-500">{`Since ${monthShort(b.tenant.joinedOn.slice(0, 7))}${b.tenant.onNotice ? ' · on notice' : ''}`}</Text> : null}
        </View>
        {b.tenant ? <Avatar name={b.tenant.name} photo={b.tenant.photo} size={32} /> : null}
        <Ionicons name="chevron-forward" size={16} color="#94A3B8" style={{ marginLeft: 8 }} />
      </TouchableOpacity>
    ))}
  </ScrollView>
);

// The bed sheet: the bed, its room, and the person on it.
const BedDetails = ({ room, bed, me, leavingOn, onRoom }) => {
  const person = bed.mine ? me : bed.tenant;
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>
      {person ? (
        <View className="items-center mb-3">
          <Avatar name={person.name} photo={person.photo} size={84} />
          <Text className="text-lg font-extrabold text-slate-800 mt-2.5">{bed.mine ? `${person.name} (you)` : person.name}</Text>
          {person.onNotice ? <NoticeTag /> : null}
        </View>
      ) : (
        <View className="items-center mb-3">
          <View className="w-[84px] h-[84px] rounded-full items-center justify-center" style={{ backgroundColor: bed.occupied ? '#F1F5F9' : '#DCFCE7' }}>
            <Ionicons name="bed-outline" size={36} color={bed.occupied ? '#64748B' : GREEN} />
          </View>
          <Text className="text-lg font-extrabold mt-2.5" style={{ color: bed.occupied ? '#1E293B' : GREEN }}>{bed.occupied ? 'Taken' : 'Vacant'}</Text>
        </View>
      )}
      {person && !bed.mine ? <PhoneRow phone={person.phone} /> : null}
      <InfoRow label="Room" value={room.roomNo} />
      <InfoRow label="Bed" value={bed.label} />
      <InfoRow label="Floor" value={room.floorName} />
      <InfoRow label="Sharing" value={`${room.sharing} beds`} />
      {person?.joinedOn ? <InfoRow label="Staying since" value={dayLabel(person.joinedOn)} /> : null}
      {leavingOn ? <InfoRow label="Leaving on" value={dayLabel(leavingOn)} valueColor={AMBER} /> : null}
      {!bed.occupied && room.rent ? <InfoRow label="Rent of this bed" value={`${inr(room.rent)} / month`} /> : null}
      {room.mine && !bed.mine && person ? <Text className="text-xs text-slate-500 mt-2">Your room mate.</Text> : null}
      <TouchableOpacity onPress={onRoom} className="flex-row items-center justify-center mt-4 py-3 rounded-xl" style={{ backgroundColor: NAVY_LIGHT }}>
        <Ionicons name="grid-outline" size={16} color={NAVY} />
        <Text className="text-[14px] font-bold ml-2" style={{ color: NAVY }}>{`All beds in Room ${room.roomNo}`}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

export default function MyPgDetailsScreen({ navigation, route }) {
  const { tenantId } = route.params;
  const { width } = useWindowDimensions();
  const [d, setD] = useState(null);
  const [photo, setPhoto] = useState(0);
  // What the sheet shows: { room } for a room, { room, bed } for a bed.
  const [open, setOpen] = useState(null);

  useEffect(() => {
    myPgApi.pg(tenantId).then(setD).catch((e) => {
      Alert.alert('Could not load', errorText(e));
      navigation.goBack();
    });
  }, [tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!d) return <Screen title="PG Details" onBack={() => navigation.goBack()}><Loading /></Screen>;
  const { pg, counts } = d;
  const images = (pg.images || []).map(resolveImageUrl).filter(Boolean);
  const myRoom = d.floors.flatMap((f) => f.rooms.map((r) => ({ ...r, floorName: f.name }))).find((r) => r.mine);
  const openRoom = (room) => setOpen({ room });
  const openBed = (room, bed) => setOpen({ room, bed });
  const mateOf = (bed) => d.roommates.find((m) => m.bedLabel === bed.label);

  return (
    <Screen title="PG Details" onBack={() => navigation.goBack()}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        {images.length ? (
          <View>
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setPhoto(Math.round(e.nativeEvent.contentOffset.x / width))}>
              {images.map((uri) => <Image key={uri} source={{ uri }} style={{ width, height: 220, backgroundColor: '#E2E8F0' }} contentFit="cover" />)}
            </ScrollView>
            {images.length > 1 ? (
              <View className="absolute bottom-2.5 self-center flex-row" style={{ gap: 5 }}>
                {images.map((u, i) => <View key={u} className="h-1.5 rounded-full" style={{ width: i === photo ? 16 : 6, backgroundColor: i === photo ? '#FFFFFF' : 'rgba(255,255,255,0.6)' }} />)}
              </View>
            ) : null}
          </View>
        ) : null}

        <View className="px-4">
          <Card className="mt-4">
            <Text className="text-xl font-extrabold text-slate-800">{pg.title}</Text>
            <TouchableOpacity disabled={!pg.locationLink} onPress={() => Linking.openURL(pg.locationLink)} className="flex-row items-start mt-1.5">
              <Ionicons name="location-outline" size={16} color="#64748B" style={{ marginTop: 1 }} />
              <Text className="flex-1 text-[13px] text-slate-600 ml-1">{[pg.location, pg.landmark ? `Near ${pg.landmark}` : null].filter(Boolean).join(' · ')}</Text>
              {pg.locationLink ? <Text style={{ color: NAVY }} className="text-xs font-bold ml-2">Map</Text> : null}
            </TouchableOpacity>
            <View className="flex-row mt-3.5 pt-3.5 border-t border-slate-100">
              {[['Floors', counts.floors], ['Rooms', counts.rooms], ['Beds', counts.beds], ['Vacant', counts.vacant]].map(([k, v]) => (
                <View key={k} className="flex-1 items-center">
                  <Text className="text-lg font-extrabold" style={{ color: k === 'Vacant' ? GREEN : '#1E293B' }}>{v}</Text>
                  <Text className="text-[11px] text-slate-500">{k}</Text>
                </View>
              ))}
            </View>
          </Card>

          {[pg.hostelType, pg.tenantPreference, pg.bathroomType, pg.furnishing, pg.gateTimings, pg.foodIncluded].some(Boolean) ? (
            <Card className="mt-2.5 py-2">
              {pg.hostelType ? <InfoRow label="PG for" value={pg.hostelType} /> : null}
              {pg.gateTimings ? <InfoRow label="Gate timings" value={pg.gateTimings} /> : null}
              {pg.foodIncluded ? <InfoRow label="Food" value="Included in rent" /> : null}
              {pg.noticeDays ? <InfoRow label="Notice period" value={`${pg.noticeDays} days`} /> : null}
              {pg.tenantPreference ? <InfoRow label="Preferred tenants" value={pg.tenantPreference} /> : null}
              {pg.bathroomType ? <InfoRow label="Bathroom" value={pg.bathroomType} /> : null}
              {pg.furnishing ? <InfoRow label="Furnishing" value={pg.furnishing} /> : null}
            </Card>
          ) : null}

          {pg.rules ? (
            <>
              <SectionTitle>House rules</SectionTitle>
              <Card><Text className="text-[14px] text-slate-700 leading-6">{pg.rules}</Text></Card>
            </>
          ) : null}

          {pg.amenities?.length ? (
            <>
              <SectionTitle>Amenities</SectionTitle>
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {pg.amenities.map((a) => (
                  <View key={a} className="flex-row items-center bg-white border border-slate-200 rounded-full px-3 py-1.5">
                    <Ionicons name="checkmark-circle" size={14} color={GREEN} />
                    <Text className="text-[13px] text-slate-700 ml-1">{a}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {pg.description ? (
            <>
              <SectionTitle>About</SectionTitle>
              <Card><Text className="text-[14px] text-slate-700 leading-5">{pg.description}</Text></Card>
            </>
          ) : null}

          {myRoom ? (
            <>
              <SectionTitle>{`My room · ${myRoom.roomNo}`}</SectionTitle>
              <Card>
                <Text className="text-[13px] text-slate-500">{`${myRoom.floorName} · ${myRoom.sharing} sharing`}</Text>
                {myRoom.rent ? <Text className="text-[13px] text-slate-500 mt-0.5">{`Rent of a bed ${inr(myRoom.rent)} / month`}</Text> : null}
                <View className="flex-row flex-wrap mt-2.5" style={{ gap: 8 }}>{myRoom.beds.map((b) => <Bed key={b.label} bed={b} onPress={() => openBed(myRoom, b)} />)}</View>
                <Text className="text-[13px] font-bold text-slate-800 mt-4 mb-2">{d.roommates.length ? 'Room mates' : 'No room mates right now'}</Text>
                {d.roommates.map((m, i) => {
                  const bed = myRoom.beds.find((b) => b.label === m.bedLabel);
                  return (
                    <TouchableOpacity
                      key={`${m.bedLabel}-${i}`}
                      disabled={!bed}
                      onPress={() => openBed(myRoom, bed)}
                      className={`flex-row items-center py-2.5 ${i ? 'border-t border-slate-100' : ''}`}
                    >
                      <Avatar name={m.name} photo={m.photo} size={44} />
                      <View className="flex-1 ml-3">
                        <Text className="text-[14px] font-bold text-slate-800">{m.name}</Text>
                        <Text className="text-xs text-slate-500">{`Bed ${m.bedLabel} · since ${dayLabel(m.joinedOn)}`}</Text>
                        {m.onNotice ? <Text className="text-xs font-bold mt-0.5" style={{ color: AMBER }}>{m.leavingOn ? `Leaving on ${dayLabel(m.leavingOn)}` : 'On notice'}</Text> : null}
                      </View>
                      {m.phone ? (
                        <TouchableOpacity onPress={() => Linking.openURL(`tel:${m.phone}`)} hitSlop={6} className="w-9 h-9 rounded-full items-center justify-center mr-2" style={{ backgroundColor: NAVY_LIGHT }}>
                          <Ionicons name="call" size={16} color={NAVY} />
                        </TouchableOpacity>
                      ) : null}
                      <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                    </TouchableOpacity>
                  );
                })}
              </Card>
            </>
          ) : null}

          <SectionTitle>Floors and rooms</SectionTitle>
          <Text className="text-xs text-slate-500 mb-2.5">Tap a room or a bed to see its details.</Text>
          <View className="flex-row mb-3" style={{ gap: 14 }}>
            {[['Your bed', NAVY, NAVY], ['Taken', '#CBD5E1', '#CBD5E1'], ['Vacant', '#FFFFFF', GREEN]].map(([k, bg, bd]) => (
              <View key={k} className="flex-row items-center">
                <View className="w-3.5 h-3.5 rounded" style={{ backgroundColor: bg, borderWidth: 1.5, borderColor: bd }} />
                <Text className="text-xs text-slate-600 ml-1.5">{k}</Text>
              </View>
            ))}
          </View>
          {d.floors.map((f) => (
            <Card key={f.id} className="mb-2.5">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-[15px] font-bold text-slate-800">{f.name}</Text>
                <Text className="text-xs text-slate-500">{`${f.rooms.length} rooms`}</Text>
              </View>
              {f.rooms.map((r, i) => {
                const room = { ...r, floorName: f.name };
                return (
                  <View key={r.id} className={`flex-row items-center py-2 ${i ? 'border-t border-slate-100' : ''}`} style={r.mine ? { backgroundColor: NAVY_LIGHT, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 10 } : undefined}>
                    <TouchableOpacity onPress={() => openRoom(room)} className="w-[84px] pr-2">
                      <Text className="text-[14px] font-bold" style={{ color: NAVY }}>{`Room ${r.roomNo}`}</Text>
                      <Text className="text-[11px] text-slate-500">{`${r.sharing} sharing`}</Text>
                      {r.rent ? <Text className="text-[11px] text-slate-500">{`${inr(r.rent)}/bed`}</Text> : null}
                    </TouchableOpacity>
                    <View className="flex-1 flex-row flex-wrap" style={{ gap: 6 }}>{r.beds.map((b) => <Bed key={b.label} bed={b} onPress={() => openBed(room, b)} />)}</View>
                  </View>
                );
              })}
            </Card>
          ))}
        </View>
      </ScrollView>

      <Sheet
        visible={!!open}
        onClose={() => setOpen(null)}
        title={open ? (open.bed ? `Room ${open.room.roomNo} · Bed ${open.bed.label}` : `Room ${open.room.roomNo}`) : ''}
      >
        {open && open.bed ? (
          <BedDetails
            room={open.room}
            bed={open.bed}
            me={d.me}
            leavingOn={open.bed.mine ? d.me?.leavingOn : open.room.mine ? mateOf(open.bed)?.leavingOn : null}
            onRoom={() => setOpen({ room: open.room })}
          />
        ) : open ? (
          <RoomDetails room={open.room} onBed={(b) => openBed(open.room, b)} />
        ) : null}
      </Sheet>
    </Screen>
  );
}
