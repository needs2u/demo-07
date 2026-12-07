// Everything that happened in the tenant's own stay, newest first: joining,
// payments, charges, complaints, agreements, attendance by month, notice and
// moving out. Nothing about room mates.
import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { myPgApi, errorText, dayLabel } from './pgApi';
import { Screen, Loading, Empty, NAVY, GREEN, RED, AMBER } from './components';

const KIND = {
  joined: ['enter-outline', NAVY],
  payment: ['checkmark-circle-outline', GREEN],
  deposit: ['shield-checkmark-outline', '#7C3AED'],
  charge: ['flash-outline', AMBER],
  complaint: ['chatbox-ellipses-outline', RED],
  resolved: ['checkmark-done-outline', GREEN],
  agreement: ['document-text-outline', NAVY],
  accepted: ['ribbon-outline', GREEN],
  attendance: ['calendar-outline', '#0891B2'],
  notice: ['alert-circle-outline', AMBER],
  exited: ['exit-outline', '#475569'],
};

export default function MyPgHistoryScreen({ navigation, route }) {
  const { tenantId, title } = route.params;
  const [events, setEvents] = useState(null);

  useEffect(() => {
    myPgApi.history(tenantId).then(setEvents).catch((e) => {
      setEvents([]);
      Alert.alert('Could not load history', errorText(e));
    });
  }, [tenantId]);

  return (
    <Screen title="My History" onBack={() => navigation.goBack()}>
      {!events ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
          {title ? <Text className="text-[13px] text-slate-500 mb-3">{title}</Text> : null}
          {events.length ? events.map((e, i) => {
            const [icon, color] = KIND[e.type] || KIND.joined;
            const last = i === events.length - 1;
            return (
              <View key={i} className="flex-row">
                <View className="items-center mr-3" style={{ width: 34 }}>
                  <View className="w-[34px] h-[34px] rounded-full items-center justify-center bg-white border border-slate-200">
                    <Ionicons name={icon} size={17} color={color} />
                  </View>
                  {!last ? <View className="flex-1 bg-slate-200" style={{ width: 2, minHeight: 14 }} /> : null}
                </View>
                <View className="flex-1 pb-4">
                  <Text className="text-[11px] font-semibold text-slate-400 mt-0.5">{dayLabel(e.date)}</Text>
                  <Text className="text-[14px] font-bold text-slate-800 mt-0.5">{e.title}</Text>
                  {e.detail ? <Text className="text-[13px] text-slate-500 mt-0.5">{e.detail}</Text> : null}
                </View>
              </View>
            );
          }) : <Empty icon="time-outline" title="Nothing yet" />}
        </ScrollView>
      )}
    </Screen>
  );
}
