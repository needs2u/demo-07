// The tenant's attendance: mark today as present or on leave, plan leave up to
// 30 days ahead, and see each month as a calendar. A day the owner marked
// stays as the owner marked it.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { myPgApi, errorText, dayLabel, dayLabelLong, thisMonth, todayStr, shiftDay } from './pgApi';
import { Screen, Loading, Card, Button, Sheet, DateField, MonthSwitcher, NAVY, GREEN, RED, AMBER } from './components';

const COLORS = { present: GREEN, absent: RED, leave: AMBER };
const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const pad = (n) => String(n).padStart(2, '0');

export default function MyPgAttendanceScreen({ navigation, route }) {
  const { tenantId, joinDate, lastDay } = route.params;
  const today = todayStr();
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState(null);
  const [next, setNext] = useState(null); // next month too, for planned leave
  const [busy, setBusy] = useState(null);
  const [planning, setPlanning] = useState(null);

  const load = useCallback(async () => {
    try {
      const nextMonth = thisMonth() === month ? shiftDay(`${month}-28`, 7).slice(0, 7) : null;
      const [cur, nxt] = await Promise.all([myPgApi.attendance(tenantId, month), nextMonth ? myPgApi.attendance(tenantId, nextMonth) : null]);
      setData(cur);
      setNext(nxt);
    } catch (e) {
      Alert.alert('Could not load attendance', errorText(e));
    }
  }, [tenantId, month]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const marks = useMemo(() => new Map([...(data?.days || []), ...(next?.days || [])].map((d) => [d.date, d.status])), [data, next]);

  const mark = async (date, status) => {
    setBusy(`${date}:${status}`);
    try {
      await myPgApi.markAttendance(tenantId, date, status);
      await load();
      return true;
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const tapDay = (d) => {
    const status = marks.get(d);
    if (d > today && status === 'leave') {
      Alert.alert('Cancel this leave?', dayLabelLong(d), [{ text: 'Keep', style: 'cancel' }, { text: 'Cancel leave', style: 'destructive', onPress: () => mark(d, null) }]);
    } else if (d > today && !status) {
      setPlanning(d);
    }
  };

  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1).getDay();
  const days = new Date(y, m, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`)];
  const todayStatus = marks.get(today);
  const maxPlan = shiftDay(today, 30);
  const upcoming = [...marks.entries()].filter(([d, s]) => d > today && s === 'leave').sort();

  return (
    <Screen title="My Attendance" onBack={() => navigation.goBack()}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <Card>
          <Text className="text-[13px] text-slate-500">{`Today · ${dayLabelLong(today)}`}</Text>
          <Text className="text-[16px] font-extrabold mt-0.5" style={{ color: todayStatus ? COLORS[todayStatus] : '#1E293B' }}>
            {todayStatus === 'present' ? 'You are marked present' : todayStatus === 'leave' ? 'You are on leave today' : todayStatus === 'absent' ? 'Marked absent by your owner' : 'Not marked yet'}
          </Text>
          <View className="flex-row mt-3" style={{ gap: 10 }}>
            <Button title="Present" icon="checkmark-circle-outline" variant={todayStatus === 'present' ? 'success' : 'outline'} className="flex-1" loading={busy === `${today}:present`} onPress={() => mark(today, 'present')} />
            <Button title="On leave" icon="airplane-outline" variant="red" className="flex-1" loading={busy === `${today}:leave`} onPress={() => mark(today, 'leave')} />
          </View>
          <Button title="Plan leave for a later day" icon="calendar-outline" variant="outline" className="mt-2.5" onPress={() => setPlanning(shiftDay(today, 1))} />
        </Card>

        {upcoming.length ? (
          <Card className="mt-2.5 py-2">
            <Text className="text-[13px] font-bold text-slate-700 py-1">Planned leave</Text>
            {upcoming.map(([d]) => (
              <View key={d} className="flex-row items-center justify-between py-1.5">
                <Text className="text-[14px] text-slate-700">{dayLabelLong(d)}</Text>
                <TouchableOpacity onPress={() => tapDay(d)} hitSlop={8}><Text style={{ color: RED }} className="text-xs font-bold">Cancel</Text></TouchableOpacity>
              </View>
            ))}
          </Card>
        ) : null}

        <View className="mt-4"><MonthSwitcher month={month} onChange={setMonth} max={thisMonth()} /></View>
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
            <Card className="mt-3">
              <View className="flex-row">
                {WEEK.map((w, i) => <Text key={i} className="text-xs font-semibold text-slate-400 text-center" style={{ width: `${100 / 7}%` }}>{w}</Text>)}
              </View>
              <View className="flex-row flex-wrap mt-1">
                {cells.map((d, i) => {
                  const status = d ? marks.get(d) : null;
                  const outside = d && ((joinDate && d < joinDate) || (lastDay && d > lastDay));
                  return (
                    <View key={i} style={{ width: `${100 / 7}%`, padding: 3 }}>
                      {d ? (
                        <TouchableOpacity
                          disabled={d <= today}
                          onPress={() => tapDay(d)}
                          className="items-center justify-center rounded-full"
                          style={{ aspectRatio: 1, backgroundColor: status ? COLORS[status] : 'transparent', borderWidth: d === today ? 1.5 : 0, borderColor: NAVY }}
                        >
                          <Text style={{ color: status ? '#FFFFFF' : outside ? '#CBD5E1' : '#1E293B' }} className="text-[14px] font-semibold">{Number(d.slice(8))}</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  );
                })}
              </View>
              <Text className="text-xs text-slate-400 mt-2 text-center">Tap a later day to plan leave. Earlier days are marked by your owner.</Text>
            </Card>
          </>
        )}
      </ScrollView>

      <Sheet visible={!!planning} onClose={() => setPlanning(null)} title="Plan leave">
        <View className="p-4">
          <DateField label="Day" required value={planning} onChange={setPlanning} minDate={shiftDay(today, 1)} maxDate={lastDay && lastDay < maxPlan ? lastDay : maxPlan} />
          <Text className="text-xs text-slate-500 -mt-2 mb-4">{`Up to 30 days ahead (till ${dayLabel(maxPlan)}). Your owner sees it on their attendance.`}</Text>
          <Button title="Mark on leave" variant="red" onPress={async () => { if (await mark(planning, 'leave')) setPlanning(null); }} loading={!!busy} />
        </View>
      </Sheet>
    </Screen>
  );
}
