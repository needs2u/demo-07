// A PG's own details (its PG record, separate from any listing): name,
// address, type, contact, defaults for new tenants and agreements, timings,
// food and house rules. New PG without pgId; edit with one.
import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pgApi, errorText } from './pgApi';
import { Screen, Loading, Field, Label, Chips, Button, BottomBar, SectionTitle, Card, NAVY } from './components';

const TYPES = ['Boys', 'Girls', 'Co-living'].map((v) => ({ value: v, label: v }));
const digits = (v) => String(v || '').replace(/\D/g, '');

export default function PgFormScreen({ navigation, route }) {
  const { pgId } = route.params || {};
  const editing = !!pgId;
  const [pg, setPg] = useState(null);
  const [f, setF] = useState(editing ? null : {
    name: '', address: '', landmark: '', locationLink: '', hostelType: '', contactName: '', contactPhone: '',
    defaultDueDay: '5', noticeDays: '30', gateTimings: '', foodIncluded: false, rules: '',
  });
  const [saving, setSaving] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));

  useEffect(() => {
    if (!editing) return;
    pgApi.pgInfo(pgId).then((p) => {
      setPg(p);
      setF({
        name: p.name || '', address: p.address || '', landmark: p.landmark || '', locationLink: p.locationLink || '', hostelType: p.hostelType || '',
        contactName: p.contactName || '', contactPhone: p.contactPhone || '', defaultDueDay: String(p.defaultDueDay ?? 5), noticeDays: String(p.noticeDays ?? 30),
        gateTimings: p.gateTimings || '', foodIncluded: !!p.foodIncluded, rules: p.rules || '',
      });
    }).catch((e) => {
      Alert.alert('Could not load', errorText(e));
      navigation.goBack();
    });
  }, [pgId]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!f.name.trim()) return Alert.alert('PG name', 'Please enter the name of your PG.');
    if (!f.address.trim()) return Alert.alert('Address', 'Please enter the address.');
    if (f.contactPhone && !/^[6-9]\d{9}$/.test(f.contactPhone)) return Alert.alert('Contact number', 'Please enter a valid 10-digit mobile number, or leave it empty.');
    const due = Number(f.defaultDueDay);
    if (!(due >= 1 && due <= 28)) return Alert.alert('Rent due day', 'Choose a day between 1 and 28.');
    setSaving(true);
    try {
      const body = { ...f, defaultDueDay: due, noticeDays: Number(f.noticeDays || 0), hostelType: f.hostelType || null };
      if (editing) {
        await pgApi.updatePg(pgId, body);
        navigation.goBack();
      } else {
        const created = await pgApi.createPg(body);
        // Switched on from its Plan screen: free trial or a plan paid in the app.
        navigation.replace(created.approvalStatus === 'approved' ? 'PgDashboard' : 'PgPlan', { pgId: created.id });
      }
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const unlink = () => Alert.alert(
    'Unlink the listing?',
    `"${pg.listing.title}" stays listed, but is no longer connected to this PG: its vacant beds stop updating, and its PG Management button would start a new PG. Nothing recorded in this PG changes.`,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Unlink', style: 'destructive', onPress: async () => { try { setPg(await pgApi.updatePg(pgId, { propertyId: null })); } catch (e) { Alert.alert('Could not unlink', errorText(e)); } } },
    ],
  );

  if (!f) return <Screen title="PG Details" onBack={() => navigation.goBack()}><Loading /></Screen>;

  return (
    <Screen title={editing ? 'PG Details' : 'Add a PG'} onBack={() => navigation.goBack()}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Field label="PG name" required value={f.name} onChangeText={(name) => set({ name })} placeholder="e.g. Sri Sai Boys PG" maxLength={80} />
          <Field label="Address" required value={f.address} onChangeText={(address) => set({ address })} placeholder="House no, street, area, city" multiline maxLength={300} inputStyle={{ minHeight: 64, textAlignVertical: 'top' }} />
          <Field label="Landmark" value={f.landmark} onChangeText={(landmark) => set({ landmark })} placeholder="e.g. Near JNTU metro" maxLength={120} />
          <Field label="Map link" value={f.locationLink} onChangeText={(locationLink) => set({ locationLink: locationLink.trim() })} placeholder="Paste a Google Maps link (optional)" autoCapitalize="none" keyboardType="url" />
          <Label>PG for</Label>
          <Chips options={TYPES} value={f.hostelType} onChange={(hostelType) => set({ hostelType: f.hostelType === hostelType ? '' : hostelType })} className="mb-4" />

          <SectionTitle>Contact for tenants</SectionTitle>
          <View className="flex-row" style={{ gap: 10 }}>
            <Field className="flex-1 mb-4" label="Name" value={f.contactName} onChangeText={(contactName) => set({ contactName })} placeholder="Owner / manager" maxLength={80} />
            <Field className="flex-1 mb-4" label="Mobile" value={f.contactPhone} onChangeText={(v) => set({ contactPhone: digits(v).slice(0, 10) })} keyboardType="phone-pad" placeholder="10 digits" />
          </View>

          <SectionTitle>Defaults</SectionTitle>
          <View className="flex-row" style={{ gap: 10 }}>
            <Field className="flex-1 mb-1" label="Rent due day" value={f.defaultDueDay} onChangeText={(v) => set({ defaultDueDay: digits(v).slice(0, 2) })} keyboardType="number-pad" />
            <Field className="flex-1 mb-1" label="Notice (days)" value={f.noticeDays} onChangeText={(v) => set({ noticeDays: digits(v).slice(0, 3) })} keyboardType="number-pad" />
          </View>
          <Text className="text-xs text-slate-400 mb-4">Used for new tenants and rental agreements; each can still be changed.</Text>

          <SectionTitle>House details</SectionTitle>
          <Field label="Gate timings" value={f.gateTimings} onChangeText={(gateTimings) => set({ gateTimings })} placeholder="e.g. 6:00 AM – 10:30 PM" maxLength={60} />
          <TouchableOpacity onPress={() => set({ foodIncluded: !f.foodIncluded })} activeOpacity={0.8} className="flex-row items-center mb-4">
            <Ionicons name={f.foodIncluded ? 'checkbox' : 'square-outline'} size={22} color={NAVY} />
            <Text className="text-[14px] text-slate-700 ml-2">Food included in rent</Text>
          </TouchableOpacity>
          <Field label="House rules" value={f.rules} onChangeText={(rules) => set({ rules })} placeholder="One per line, e.g. No smoking" multiline maxLength={3000} inputStyle={{ minHeight: 110, textAlignVertical: 'top' }} />

          {editing && pg ? (
            <Card className="mt-1">
              <Text className="text-[13px] font-bold text-slate-700">Public listing</Text>
              <Text className="text-[13px] text-slate-500 mt-1">
                {pg.listing ? `Linked to "${pg.listing.title}". Its vacant beds update from this PG.` : 'Not listed for renters. This PG is only managed here.'}
              </Text>
              {pg.listing ? (
                <TouchableOpacity onPress={unlink} className="mt-2"><Text style={{ color: '#DC2626' }} className="text-[13px] font-bold">Unlink listing</Text></TouchableOpacity>
              ) : null}
            </Card>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <BottomBar><Button title={editing ? 'Save details' : 'Add PG'} onPress={save} loading={saving} /></BottomBar>
    </Screen>
  );
}
