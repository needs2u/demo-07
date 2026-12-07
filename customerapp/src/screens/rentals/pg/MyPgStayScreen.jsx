// The tenant's home for one PG stay: the PG and their room and room mates,
// today's attendance, rent due, the rental agreement, and a menu into the
// ledger book, attendance, complaints, agreement, history, PG details and ID.
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Linking, RefreshControl } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { resolveImageUrl } from '../../../api/client';
import { myPgApi, errorText, inr, dayLabel, dayLabelLong, todayStr } from './pgApi';
import { Screen, Loading, Card, Button, StatusPill, Avatar, Sheet, DateField, PhotoStrip, SectionTitle, NAVY, NAVY_LIGHT, HEADER_BG, GREEN, RED, AMBER } from './components';

const digits = (phone) => String(phone || '').replace(/\D/g, '').slice(-10);

// Terms & Conditions has its own colour so it stands out.
const PURPLE = '#7C3AED';
const PURPLE_LIGHT = '#F3E8FF';

// `wide`: the whole row (the odd tile out).
const Tile = ({ icon, label, sub, color = NAVY, bg = NAVY_LIGHT, onPress, badge, wide }) => (
  <TouchableOpacity onPress={onPress} activeOpacity={0.8} className="bg-white rounded-2xl border border-slate-200 p-3.5" style={{ width: wide ? '100%' : '48.5%', borderColor: color === NAVY ? undefined : bg }}>
    <View className="flex-row items-center justify-between">
      <View style={{ backgroundColor: bg }} className="w-9 h-9 rounded-xl items-center justify-center">
        <Ionicons name={icon} size={19} color={color} />
      </View>
      {badge ? <View style={{ backgroundColor: RED }} className="min-w-[20px] h-5 px-1.5 rounded-full items-center justify-center"><Text className="text-[11px] font-bold text-white">{badge}</Text></View> : null}
    </View>
    <Text className="text-[14px] font-bold text-slate-800 mt-2.5">{label}</Text>
    {sub ? <Text className="text-[11px] text-slate-500 mt-0.5" numberOfLines={1}>{sub}</Text> : null}
  </TouchableOpacity>
);

export default function MyPgStayScreen({ navigation, route }) {
  const { tenantId } = route.params;
  const [s, setS] = useState(null);
  const [pg, setPg] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      const [stay, details] = await Promise.all([myPgApi.stay(tenantId), myPgApi.pg(tenantId).catch(() => null)]);
      setS(stay);
      setPg(details);
    } catch (e) {
      Alert.alert('Could not load your stay', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [tenantId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!s) return <Screen title="My PG" onBack={() => navigation.goBack()}><Loading /></Screen>;

  const staying = s.status !== 'exited';
  // What the PG's plan includes, and whether it has ended (read-only).
  const has = (feature) => s.plan?.features?.[feature] !== false;
  const readOnly = !!s.plan?.readOnly;
  const ownerPhone = digits(s.pg.ownerPhone);
  const nextDue = s.dues.filter((d) => d.balance > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const hero = resolveImageUrl(pg?.pg?.images?.[0] || s.pg.image);
  const mark = s.todayMark;

  const markToday = async (status) => {
    setBusy(status);
    try {
      await myPgApi.markAttendance(tenantId, s.today || todayStr(), status);
      load();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const call = () => Linking.openURL(`tel:${ownerPhone}`);
  const whatsapp = () => {
    const text = encodeURIComponent(`Hi, this is ${s.name} from ${s.pg.title}${s.roomNo ? `, Room ${s.roomNo}` : ''}.`);
    Linking.openURL(`https://wa.me/91${ownerPhone}?text=${text}`).catch(() => Alert.alert('WhatsApp is not available', `You can call the owner on ${ownerPhone}.`));
  };

  const saveNotice = async () => {
    setBusy('notice');
    try {
      await myPgApi.giveNotice(tenantId, notice);
      setNotice(null);
      load();
      Alert.alert('Notice given', `Your owner has been told you plan to leave on ${dayLabel(notice)}.`);
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const agreementSub = !s.agreement ? 'Not shared yet' : s.agreement.status === 'sent' ? 'Waiting for you' : 'Accepted';
  // The PG's terms: signed by this tenant (this version)?
  const hasTerms = !!pg?.pg?.terms;
  const termsToSign = hasTerms && staying && !readOnly && !pg?.me?.termsSigned;
  const termsSub = !pg ? "Your PG's terms" : !hasTerms ? 'Not added yet' : pg.me?.termsSigned ? 'Signed' : staying ? 'Please sign' : 'Not signed';

  return (
    <Screen title="My PG" onBack={() => navigation.goBack()}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
        {/* The PG */}
        <TouchableOpacity activeOpacity={0.9} onPress={() => navigation.navigate('MyPgDetails', { tenantId })}>
          {hero ? <Image source={{ uri: hero }} style={{ width: '100%', height: 170, backgroundColor: '#E2E8F0' }} contentFit="cover" /> : <View style={{ height: 24, backgroundColor: HEADER_BG }} />}
        </TouchableOpacity>
        <View className="px-4" style={{ marginTop: hero ? -36 : -12 }}>
          <Card>
            <View className="flex-row items-start">
              <View className="flex-1 mr-2">
                <Text className="text-lg font-extrabold text-slate-800" numberOfLines={2}>{s.pg.title}</Text>
                <Text className="text-xs text-slate-500 mt-0.5" numberOfLines={2}>{s.pg.location}</Text>
              </View>
              <StatusPill status={s.status} />
            </View>
            <View className="flex-row mt-3.5 pt-3.5 border-t border-slate-100">
              {[['Room', s.roomNo || '-'], ['Bed', s.bedLabel || '-'], ['Sharing', s.sharing ? `${s.sharing}` : '-'], ['Floor', s.floorName ? s.floorName.replace(' Floor', '') : '-']].map(([label, value]) => (
                <View key={label} className="flex-1 items-center">
                  <Text className="text-[15px] font-extrabold text-slate-800" numberOfLines={1}>{value}</Text>
                  <Text className="text-[11px] text-slate-500 mt-0.5">{label}</Text>
                </View>
              ))}
            </View>
            {staying && pg?.roommates ? (
              <TouchableOpacity onPress={() => navigation.navigate('MyPgDetails', { tenantId })} className="flex-row items-center mt-3.5 pt-3 border-t border-slate-100" activeOpacity={0.8}>
                <View className="flex-row mr-2.5">
                  {pg.roommates.slice(0, 4).map((m, i) => (
                    <View key={i} style={{ marginLeft: i ? -10 : 0, borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 20 }}><Avatar name={m.name} photo={m.photo} size={30} /></View>
                  ))}
                </View>
                <Text className="flex-1 text-[13px] text-slate-600" numberOfLines={1}>
                  {pg.roommates.length ? `Room mates: ${pg.roommates.map((m) => m.name.split(' ')[0]).join(', ')}` : 'No room mates right now'}
                </Text>
                <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
              </TouchableOpacity>
            ) : null}
          </Card>

          {readOnly ? (
            <Card className="mt-3 flex-row items-center" style={{ backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' }}>
              <Ionicons name="lock-closed-outline" size={20} color="#475569" />
              <Text className="flex-1 text-[13px] text-slate-700 ml-2">Your PG's plan on Needs2U has ended, so you can see everything but not change anything for now. Your owner can renew it.</Text>
            </Card>
          ) : null}

          {/* Today */}
          {staying && has('attendance') ? (
            <Card className="mt-3">
              <View className="flex-row items-center justify-between">
                <View>
                  <Text className="text-[12px] text-slate-500">{`Today · ${dayLabelLong(s.today || todayStr())}`}</Text>
                  <Text className="text-[15px] font-extrabold mt-0.5" style={{ color: mark ? { present: GREEN, absent: RED, leave: AMBER }[mark.status] : '#1E293B' }}>
                    {!mark ? 'Mark your attendance' : mark.status === 'present' ? 'Present' : mark.status === 'leave' ? 'On leave' : 'Absent'}
                    {mark && !mark.byMe ? <Text className="text-xs font-semibold text-slate-400">  (by owner)</Text> : null}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => navigation.navigate('MyPgAttendance', { tenantId, joinDate: s.joinDate, lastDay: s.lastDay })} hitSlop={8}>
                  <Text style={{ color: NAVY }} className="text-xs font-bold">Calendar</Text>
                </TouchableOpacity>
              </View>
              {!readOnly && (!mark || mark.byMe) ? (
                <View className="flex-row mt-3" style={{ gap: 10 }}>
                  <Button title="Present" icon="checkmark-circle-outline" variant={mark?.status === 'present' ? 'success' : 'outline'} className="flex-1" loading={busy === 'present'} onPress={() => markToday('present')} />
                  <Button title="On leave" icon="airplane-outline" variant="red" className="flex-1" loading={busy === 'leave'} onPress={() => markToday('leave')} />
                </View>
              ) : null}
            </Card>
          ) : null}

          {/* Rent */}
          <Card className="mt-3" onPress={() => navigation.navigate('PgLedger', { mode: 'tenant', tenantId })} style={nextDue?.overdue ? { backgroundColor: '#FEF2F2', borderColor: '#FECACA' } : undefined}>
            <View className="flex-row items-center">
              <View style={{ backgroundColor: nextDue?.overdue ? '#FEE2E2' : NAVY_LIGHT }} className="w-10 h-10 rounded-xl items-center justify-center mr-3">
                <Ionicons name="wallet-outline" size={20} color={nextDue?.overdue ? RED : NAVY} />
              </View>
              <View className="flex-1">
                <Text className="text-[12px] text-slate-500">
                  {s.balance > 0 ? (nextDue ? `${nextDue.title} ${nextDue.overdue ? 'was due' : 'is due'} on ${dayLabel(nextDue.dueDate)}` : 'Balance due') : 'Rent'}
                </Text>
                <Text className="text-[18px] font-extrabold" style={{ color: s.balance > 0 ? (nextDue?.overdue ? RED : '#1E293B') : GREEN }}>
                  {s.balance > 0 ? `${inr(s.balance)} to pay` : 'All paid'}
                </Text>
                <Text className="text-[11px] text-slate-500 mt-0.5">{`${inr(s.rent)} a month · deposit ${inr(s.deposit)} · paid so far ${inr(s.totalPaid)}`}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </View>
          </Card>

          {s.status === 'notice' ? (
            <Card className="mt-3 flex-row items-center" style={{ backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }}>
              <Ionicons name="alert-circle-outline" size={22} color={AMBER} />
              <Text className="flex-1 text-[13px] text-amber-800 ml-2">{`You have given notice. Last day: ${dayLabel(s.lastDay)}. To change it, talk to your owner.`}</Text>
            </Card>
          ) : null}
          {!staying ? (
            <Card className="mt-3 flex-row items-center" style={{ backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' }}>
              <Ionicons name="time-outline" size={22} color="#475569" />
              <Text className="flex-1 text-[13px] text-slate-700 ml-2">{`Past stay: you left on ${dayLabel(s.exitDate)}.${s.depositRefund != null ? ` Deposit refunded: ${inr(s.depositRefund)}.` : ''}`}</Text>
            </Card>
          ) : null}

          {s.agreement?.status === 'sent' && has('agreements') && !readOnly ? (
            <Card className="mt-3 flex-row items-center" onPress={() => navigation.navigate('PgAgreement', { mode: 'tenant', tenantId })} style={{ backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }}>
              <Ionicons name="document-text-outline" size={22} color={AMBER} />
              <Text className="flex-1 text-[13px] text-amber-800 ml-2 font-semibold">Your owner sent a rental agreement. Tap to read and accept.</Text>
              <Ionicons name="chevron-forward" size={16} color={AMBER} />
            </Card>
          ) : null}

          {/* Menu */}
          <SectionTitle>My stay</SectionTitle>
          <View className="flex-row flex-wrap justify-between" style={{ rowGap: 10 }}>
            <Tile icon="book-outline" label="Ledger Book" sub="Rent, charges, payments" onPress={() => navigation.navigate('PgLedger', { mode: 'tenant', tenantId })} />
            {has('attendance') ? <Tile icon="calendar-outline" label="Attendance" sub={readOnly ? 'See your days' : 'Mark & plan leave'} onPress={() => navigation.navigate('MyPgAttendance', { tenantId, joinDate: s.joinDate, lastDay: s.lastDay })} /> : null}
            {has('agreements') ? <Tile icon="document-text-outline" label="Agreement" sub={agreementSub} onPress={() => navigation.navigate('PgAgreement', { mode: 'tenant', tenantId })} badge={s.agreement?.status === 'sent' && !readOnly ? '1' : null} /> : null}
            {has('complaints') ? <Tile icon="chatbox-ellipses-outline" label="Complaints" sub={s.openComplaints ? `${s.openComplaints} open` : 'Raise & track'} onPress={() => navigation.navigate('MyPgComplaints', { tenantId, canRaise: staying && !readOnly, pgTitle: s.pg.title })} /> : null}
            <Tile icon="time-outline" label="My History" sub="Everything in this stay" onPress={() => navigation.navigate('MyPgHistory', { tenantId, title: s.pg.title })} />
            {has('terms') ? <Tile
              icon="reader-outline"
              label="Terms & Conditions"
              sub={termsSub}
              color={PURPLE}
              bg={PURPLE_LIGHT}
              badge={termsToSign ? '1' : null}
              onPress={() => navigation.navigate('PgTerms', { mode: 'tenant', tenantId, canSign: staying && !readOnly })}
            /> : null}
            <Tile icon="business-outline" label="PG Details" sub="Floors, rooms, room mates" wide onPress={() => navigation.navigate('MyPgDetails', { tenantId })} />
          </View>

          {s.idProofs?.length || s.idNumberMasked ? (
            <>
              <SectionTitle>My ID proof</SectionTitle>
              <Card>
                {s.idNumberMasked ? <Text className="text-[13px] text-slate-600 mb-2">{`${s.idType || 'ID'}: ${s.idNumberMasked}`}</Text> : null}
                {s.idProofs?.length ? <PhotoStrip items={s.idProofs} urlOf={(k) => myPgApi.fileUrl(tenantId, k)} size={76} /> : null}
                <Text className="text-[11px] text-slate-400 mt-2">Shared with your PG owner only.</Text>
              </Card>
            </>
          ) : null}

          {ownerPhone ? (
            <>
              <SectionTitle>PG owner</SectionTitle>
              <Card>
                <Text className="text-[15px] font-bold text-slate-800">{s.pg.ownerName || 'Owner'}</Text>
                <View className="flex-row mt-3" style={{ gap: 10 }}>
                  <Button title="Call" icon="call-outline" variant="outline" className="flex-1" onPress={call} />
                  <Button title="WhatsApp" icon="logo-whatsapp" variant="outline" className="flex-1" onPress={whatsapp} />
                </View>
              </Card>
            </>
          ) : null}

          {s.status === 'active' && !readOnly ? (
            <Button title="Give move-out notice" icon="exit-outline" variant="danger" className="mt-5" onPress={() => setNotice(todayStr())} />
          ) : null}
        </View>
      </ScrollView>

      <Sheet visible={!!notice} onClose={() => setNotice(null)} title="Give move-out notice">
        <View className="p-4">
          <Text className="text-sm text-slate-600 mb-3">Choose the last day you plan to stay. Your PG owner is told straight away.</Text>
          <DateField label="Last day" required value={notice} onChange={setNotice} minDate={todayStr()} />
          <Button title="Give notice" onPress={saveNotice} loading={busy === 'notice'} />
        </View>
      </Sheet>
    </Screen>
  );
}
