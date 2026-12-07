// Profile → My PG: the PG stays found for the signed-in mobile number. A stay
// the owner added is confirmed once ("Is this you?") before anything in it is
// shown; after that it opens straight into the stay.
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, Alert, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { myPgApi, errorText, inr, dayLabel } from './pgApi';
import { Screen, Loading, Card, Button, StatusPill, Empty, NAVY, NAVY_LIGHT, RED } from './components';

const where = (s) => [s.roomNo ? `Room ${s.roomNo}` : null, s.bedLabel ? `Bed ${s.bedLabel}` : null].filter(Boolean).join(' · ');

const PendingCard = ({ stay, onDone }) => {
  const [busy, setBusy] = useState(null);
  const answer = async (yes) => {
    setBusy(yes ? 'yes' : 'no');
    try {
      await (yes ? myPgApi.confirm(stay.id) : myPgApi.decline(stay.id));
      onDone(yes ? stay.id : null);
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
      setBusy(null);
    }
  };
  return (
    <Card className="mb-3" style={{ borderColor: '#C7D2FE', borderWidth: 1.5 }}>
      <View className="flex-row items-center mb-2">
        <View style={{ backgroundColor: NAVY_LIGHT }} className="w-10 h-10 rounded-xl items-center justify-center mr-3">
          <Ionicons name="bed-outline" size={20} color={NAVY} />
        </View>
        <View className="flex-1">
          <Text className="text-[15px] font-extrabold text-slate-800" numberOfLines={1}>{stay.pg.title}</Text>
          <Text className="text-xs text-slate-500" numberOfLines={1}>{stay.pg.location}</Text>
        </View>
      </View>
      <Text className="text-[14px] text-slate-700 leading-5">
        {`You've been added as a tenant${where(stay) ? ` in ${where(stay)}` : ''}, from ${dayLabel(stay.joinDate)}, under the name `}
        <Text className="font-bold">{stay.name}</Text>
        {'. Is this you?'}
      </Text>
      <View className="flex-row mt-3.5" style={{ gap: 10 }}>
        <Button title="Not me" variant="outline" className="flex-1" onPress={() => answer(false)} loading={busy === 'no'} disabled={!!busy} />
        <Button title="Yes, it's me" className="flex-1" onPress={() => answer(true)} loading={busy === 'yes'} disabled={!!busy} />
      </View>
    </Card>
  );
};

const StayCard = ({ stay, onPress }) => (
  <Card className="mb-3" onPress={onPress}>
    <View className="flex-row items-center">
      <View style={{ backgroundColor: NAVY_LIGHT }} className="w-11 h-11 rounded-xl items-center justify-center mr-3">
        <Ionicons name={stay.status === 'exited' ? 'time-outline' : 'bed-outline'} size={22} color={NAVY} />
      </View>
      <View className="flex-1 mr-2">
        <Text className="text-[15px] font-extrabold text-slate-800" numberOfLines={1}>{stay.pg.title}</Text>
        <Text className="text-xs text-slate-500 mt-0.5" numberOfLines={1}>
          {stay.status === 'exited' ? `Past stay · left ${dayLabel(stay.exitDate)}` : where(stay) || stay.pg.location}
        </Text>
      </View>
      <StatusPill status={stay.status} />
    </View>
    {stay.status !== 'exited' ? (
      <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-slate-100">
        <Text className="text-[13px] text-slate-500">{stay.balance > 0 ? 'Rent pending' : 'Rent'}</Text>
        <Text className="text-[14px] font-bold" style={{ color: stay.balance > 0 ? RED : '#1E293B' }}>
          {stay.balance > 0 ? inr(stay.balance) : 'All paid'}
        </Text>
      </View>
    ) : null}
  </Card>
);

export default function MyPgScreen({ navigation }) {
  const [stays, setStays] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (afterConfirm) => {
    try {
      const list = await myPgApi.stays();
      setStays(list);
      // Only one stay and nothing to confirm: open it straight away.
      const confirmed = list.filter((s) => s.confirmed);
      const target = afterConfirm || (list.length === 1 && confirmed.length === 1 ? confirmed[0].id : null);
      if (target) navigation.replace('MyPgStay', { tenantId: target });
    } catch (e) {
      setStays((s) => s || []);
      Alert.alert('Could not load', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [navigation]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const pending = (stays || []).filter((s) => !s.confirmed);
  const confirmed = (stays || []).filter((s) => s.confirmed);

  return (
    <Screen title="My PG" onBack={() => navigation.goBack()}>
      {!stays ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
          {pending.map((s) => <PendingCard key={s.id} stay={s} onDone={(id) => load(id)} />)}
          {confirmed.map((s) => <StayCard key={s.id} stay={s} onPress={() => navigation.navigate('MyPgStay', { tenantId: s.id })} />)}
          {!stays.length ? (
            <Empty
              icon="bed-outline"
              title="No PG stay found"
              body="When a PG owner adds you as a tenant with your mobile number, your stay shows up here."
            />
          ) : null}
        </ScrollView>
      )}
    </Screen>
  );
}
