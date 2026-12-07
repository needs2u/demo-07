// Profile → PG Management: the owner's PGs, each run in PG Management with its
// own record (a PG listing's PG, or one added here without a listing).
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, Alert, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, errorText } from './pgApi';
import { Screen, Loading, Card, Button, BottomBar, Empty, NAVY, NAVY_LIGHT, GREEN } from './components';

export default function PgListScreen({ navigation }) {
  const [pgs, setPgs] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setPgs(await pgApi.myPgs());
    } catch (e) {
      setPgs((p) => p || []);
      Alert.alert('Could not load your PGs', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen title="PG Management" onBack={() => navigation.goBack()}>
      {!pgs ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
          {pgs.length ? pgs.map((pg) => (
            <Card
              key={pg.id}
              className="mb-3"
              onPress={() => (pg.approvalStatus === 'approved'
                ? navigation.navigate('PgDashboard', { pgId: pg.id })
                : pg.approvalStatus === 'revoked'
                ? Alert.alert('PG Management is switched off', `${pg.reviewNote ? `Reason: ${pg.reviewNote}\n\n` : ''}Please contact Needs2U support.`)
                // Not on yet: start the free trial or pay for a plan.
                : navigation.navigate('PgPlan', { pgId: pg.id }))}
            >
              <View className="flex-row items-center">
                <View style={{ backgroundColor: NAVY_LIGHT }} className="w-11 h-11 rounded-xl items-center justify-center mr-3">
                  <Ionicons name="business-outline" size={22} color={NAVY} />
                </View>
                <View className="flex-1 mr-2">
                  <Text className="text-[15px] font-extrabold text-slate-800" numberOfLines={1}>{pg.name}</Text>
                  <Text className="text-xs text-slate-500 mt-0.5" numberOfLines={1}>{pg.address}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </View>
              <View className="flex-row mt-3 pt-3 border-t border-slate-100">
                {[['Rooms', pg.counts.rooms], ['Beds', pg.counts.beds], ['Tenants', pg.counts.tenants], ['Vacant', Math.max(0, pg.counts.beds - pg.counts.tenants)]].map(([k, v]) => (
                  <View key={k} className="flex-1 items-center">
                    <Text className="text-[15px] font-extrabold" style={{ color: k === 'Vacant' ? GREEN : '#1E293B' }}>{v}</Text>
                    <Text className="text-[11px] text-slate-500">{k}</Text>
                  </View>
                ))}
              </View>
              <Text className="text-[11px] text-slate-400 mt-2.5">{pg.listing ? `Listed as "${pg.listing.title}"` : 'Not listed for renters'}</Text>
              {pg.approvalStatus !== 'approved' ? (
                <View className="flex-row items-center mt-2 self-start rounded-full px-2.5 py-1" style={{ backgroundColor: pg.approvalStatus === 'revoked' ? '#E2E8F0' : '#FEF3C7' }}>
                  <Ionicons name={pg.approvalStatus === 'revoked' ? 'alert-circle-outline' : 'ribbon-outline'} size={13} color={pg.approvalStatus === 'revoked' ? '#475569' : '#92400E'} />
                  <Text className="text-[11px] font-bold ml-1" style={{ color: pg.approvalStatus === 'revoked' ? '#475569' : '#92400E' }}>
                    {pg.approvalStatus === 'revoked' ? 'Switched off' : 'Not started · start free trial or choose a plan'}
                  </Text>
                </View>
              ) : null}
            </Card>
          )) : (
            <Empty
              icon="business-outline"
              title="No PG yet"
              body="Add your PG to manage its rooms, tenants, rent and attendance. A PG listing's PG Management button in My Properties opens it too."
            />
          )}
        </ScrollView>
      )}
      <BottomBar>
        <Button title="Add a PG" icon="add-circle-outline" onPress={() => navigation.navigate('PgForm', {})} />
      </BottomBar>
    </Screen>
  );
}
