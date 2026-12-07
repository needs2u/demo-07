// A tenant's complaints to their PG owner: raise one and follow its status.
// The owner sees it in PG Management → Complaints and gets a notification.
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, Alert, RefreshControl, KeyboardAvoidingView, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { myPgApi, errorText, dayLabel } from './pgApi';
import { Screen, Loading, Card, Button, BottomBar, StatusPill, Sheet, Field, Chips, Empty, NAVY } from './components';

const COMMON = ['Water', 'Wi-Fi', 'Electricity', 'Cleaning', 'Food', 'Plumbing', 'AC / Fan', 'Other'];

export default function MyPgComplaintsScreen({ navigation, route }) {
  const { tenantId, canRaise, pgTitle } = route.params;
  const [list, setList] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setList(await myPgApi.complaints(tenantId));
    } catch (e) {
      setList((l) => l || []);
      Alert.alert('Could not load complaints', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [tenantId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const save = async () => {
    const title = form.title === 'Other' || !form.title ? form.other.trim() : form.title;
    if (!title) {
      Alert.alert('What is the problem?', 'Choose one or type it in.');
      return;
    }
    setBusy(true);
    try {
      await myPgApi.addComplaint(tenantId, { title, description: form.description.trim() || undefined });
      setForm(null);
      load();
    } catch (e) {
      Alert.alert('Could not send', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Complaints" onBack={() => navigation.goBack()}>
      {!list ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
          {list.length ? list.map((c) => (
            <Card key={c.id} className="mb-2.5">
              <View className="flex-row items-start justify-between">
                <Text className="text-[15px] font-bold text-slate-800 flex-1 mr-2">{c.title}</Text>
                <StatusPill status={c.status} />
              </View>
              {c.description ? <Text className="text-[13px] text-slate-600 mt-1">{c.description}</Text> : null}
              <Text className="text-xs text-slate-400 mt-2">
                {[`Raised ${dayLabel(c.createdAt)}`, c.raisedBy === 'owner' ? 'by the owner' : null, c.resolvedAt ? `resolved ${dayLabel(c.resolvedAt)}` : null].filter(Boolean).join(' · ')}
              </Text>
            </Card>
          )) : (
            <Empty icon="chatbox-ellipses-outline" title="No complaints" body={canRaise ? `Something not working at ${pgTitle || 'your PG'}? Tell your owner here.` : undefined} />
          )}
        </ScrollView>
      )}
      {canRaise ? (
        <BottomBar>
          <Button title="Raise a complaint" icon="add-circle-outline" onPress={() => setForm({ title: '', other: '', description: '' })} />
        </BottomBar>
      ) : null}

      <Sheet visible={!!form} onClose={() => setForm(null)} title="Raise a complaint">
        {form ? (
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
              <Text className="text-[13px] font-semibold text-slate-600 mb-2">What is the problem?</Text>
              <Chips options={COMMON.map((c) => ({ value: c, label: c }))} value={form.title} onChange={(title) => setForm({ ...form, title })} className="mb-4" />
              {form.title === 'Other' ? (
                <Field label="Problem" required value={form.other} onChangeText={(other) => setForm({ ...form, other })} placeholder="e.g. Room door lock broken" maxLength={120} />
              ) : null}
              <Field
                label="Details"
                value={form.description}
                onChangeText={(description) => setForm({ ...form, description })}
                placeholder="Anything that helps the owner fix it"
                multiline
                maxLength={1000}
                inputStyle={{ minHeight: 90, textAlignVertical: 'top' }}
              />
              <Button title="Send to owner" onPress={save} loading={busy} />
            </ScrollView>
          </KeyboardAvoidingView>
        ) : null}
      </Sheet>
    </Screen>
  );
}
