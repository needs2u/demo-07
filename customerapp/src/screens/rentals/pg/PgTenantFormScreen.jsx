import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pickImages } from '../../../lib/imagePicker';
import { pgApi, errorText, uploadPgPhoto, uploadPrivatePhoto, todayStr } from './pgApi';
import { Screen, Loading, Field, SelectField, DateField, Button, BottomBar, Avatar, SectionTitle, Label, PhotoStrip, NAVY } from './components';

const ID_TYPES = ['Aadhaar', 'PAN', 'Driving Licence', 'Voter ID', 'Passport', 'Other'].map((v) => ({ value: v, label: v }));
const ordinal = (n) => {
  if (n >= 11 && n <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
};
const DUE_DAYS = Array.from({ length: 28 }, (_, i) => ({ value: i + 1, label: `${ordinal(i + 1)} of every month` }));

// Add a tenant to a vacant bed, or edit one (route.params.tenantId).
export default function PgTenantFormScreen({ navigation, route }) {
  const { pgId, tenantId, bedId: presetBed } = route.params || {};
  const editing = !!tenantId;
  const [beds, setBeds] = useState(null);
  const [current, setCurrent] = useState(null);
  const [form, setForm] = useState({
    name: '', phone: '', photo: null, idType: 'Aadhaar', idNumber: '', emergencyName: '', emergencyPhone: '',
    bedId: presetBed || null, joinDate: todayStr(), rent: '', deposit: '', dueDay: 5, note: '', idProofs: [],
  });
  const [saving, setSaving] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    (async () => {
      try {
        const [vacant, tenant] = await Promise.all([pgApi.vacantBeds(pgId), editing ? pgApi.tenant(pgId, tenantId) : null]);
        if (tenant) {
          setCurrent(tenant);
          setForm({
            name: tenant.name, phone: tenant.phone, photo: tenant.photo, idType: tenant.idType || 'Aadhaar', idNumber: '',
            emergencyName: tenant.emergencyName || '', emergencyPhone: tenant.emergencyPhone || '', bedId: tenant.bedId,
            joinDate: tenant.joinDate, rent: String(tenant.rent), deposit: String(tenant.deposit || ''), dueDay: tenant.dueDay, note: tenant.note || '',
            idProofs: tenant.idProofs || [],
          });
          // The tenant's own bed is a choice too.
          setBeds([{ id: tenant.bedId, roomNo: tenant.roomNo, label: tenant.bedLabel, sharing: tenant.sharing, floorName: tenant.floorName, current: true }, ...vacant]);
        } else {
          setBeds(vacant);
          const preset = vacant.find((b) => b.id === presetBed);
          if (preset?.rent) set({ rent: String(preset.rent) });
        }
      } catch (e) {
        Alert.alert('Could not load', errorText(e));
        navigation.goBack();
      }
    })();
  }, [pgId, tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new tenant's rent is due on the PG's usual day.
  useEffect(() => {
    if (editing) return;
    pgApi.pgInfo(pgId).then((pg) => { if (pg?.defaultDueDay) set({ dueDay: pg.defaultDueDay }); }).catch(() => {});
  }, [pgId, editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const chooseBed = (bedId) => {
    const bed = beds.find((b) => b.id === bedId);
    set({ bedId, ...(!editing && bed?.rent ? { rent: String(bed.rent) } : {}) });
  };

  const pickPhoto = async () => {
    const [uri] = await pickImages({ allowsEditing: true, aspect: [1, 1] });
    if (uri) set({ photo: uri });
  };

  const save = async () => {
    if (!form.name.trim()) return Alert.alert('Name needed', 'Please enter the full name.');
    if (!/^[6-9]\d{9}$/.test(form.phone.replace(/\D/g, '').slice(-10))) return Alert.alert('Mobile number', 'Please enter a valid 10-digit mobile number.');
    if (!form.bedId) return Alert.alert('Room & bed', 'Please choose a room and bed.');
    if (!form.rent) return Alert.alert('Monthly rent', 'Please enter the monthly rent.');
    setSaving(true);
    try {
      let photo = form.photo;
      if (photo && !/^https?:\/\//.test(photo)) {
        try {
          photo = await uploadPgPhoto(photo);
        } catch (e) {
          setSaving(false);
          return Alert.alert('Photo not uploaded', errorText(e, 'The photo could not be uploaded. Try again or remove it.'));
        }
      }
      // ID proof photos go to the PG's private files first.
      const idProofs = [];
      try {
        for (const p of form.idProofs) idProofs.push(/^(file|content|ph):/.test(p) ? await uploadPrivatePhoto(pgId, p) : p);
      } catch (e) {
        setSaving(false);
        return Alert.alert('ID photo not uploaded', errorText(e, 'The ID proof photo could not be uploaded. Try again or remove it.'));
      }
      const body = {
        idProofs,
        name: form.name, phone: form.phone, photo, emergencyName: form.emergencyName, emergencyPhone: form.emergencyPhone,
        bedId: form.bedId, joinDate: form.joinDate, rent: Number(form.rent), deposit: Number(form.deposit || 0), dueDay: form.dueDay, note: form.note,
      };
      // The ID is only sent when typed; only its last 4 digits are kept.
      if (form.idNumber.trim()) Object.assign(body, { idType: form.idType, idNumber: form.idNumber });
      if (editing) {
        await pgApi.updateTenant(pgId, tenantId, body);
        navigation.goBack();
      } else {
        const tenant = await pgApi.addTenant(pgId, body);
        navigation.replace('PgTenantDetail', { pgId, tenantId: tenant.id });
      }
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  if (!beds) return <Screen title={editing ? 'Edit Tenant' : 'Add Tenant'} onBack={() => navigation.goBack()}><Loading /></Screen>;

  const bedOptions = beds.map((b) => ({ value: b.id, label: `Room ${b.roomNo} - Bed ${b.label}${b.current ? ' (current)' : ''}`, sub: [b.floorName, b.sharing ? `${b.sharing} sharing` : null, b.rent ? `₹${b.rent}` : null, b.guest ? `Guest ${b.guest.guestName} staying now` : null].filter(Boolean).join(' · ') }));

  return (
    <Screen title={editing ? 'Edit Tenant' : 'Add Tenant'} onBack={() => navigation.goBack()}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={pickPhoto} className="self-center mb-5" activeOpacity={0.8}>
            {form.photo ? <Avatar name={form.name} photo={form.photo} size={88} /> : (
              <View className="w-[88px] h-[88px] rounded-full bg-slate-200 items-center justify-center">
                <Ionicons name="person" size={44} color="#94A3B8" />
              </View>
            )}
            <View style={{ backgroundColor: NAVY }} className="absolute bottom-0 right-0 w-8 h-8 rounded-full items-center justify-center border-2 border-white">
              <Ionicons name="camera" size={15} color="#FFFFFF" />
            </View>
          </TouchableOpacity>

          <Field label="Full Name" required value={form.name} onChangeText={(name) => set({ name })} placeholder="e.g. Ravi Kumar" maxLength={80} />
          <Field label="Mobile" required value={form.phone} onChangeText={(phone) => set({ phone: phone.replace(/[^\d]/g, '').slice(0, 10) })} keyboardType="phone-pad" placeholder="10-digit mobile number" />

          <SelectField label="ID proof type" value={form.idType} options={ID_TYPES} onChange={(idType) => set({ idType })} />
          <Field
            label={`${form.idType} number`}
            value={form.idNumber}
            onChangeText={(idNumber) => set({ idNumber })}
            keyboardType={form.idType === 'Aadhaar' ? 'number-pad' : 'default'}
            autoCapitalize="characters"
            placeholder={current?.idNumberMasked ? `Saved: ${current.idNumberMasked}` : form.idType === 'Aadhaar' ? '12-digit Aadhaar number' : 'ID number'}
            hint="Only the last 4 digits are saved."
            maxLength={form.idType === 'Aadhaar' ? 14 : 20}
          />
          <Label>ID proof photos</Label>
          <PhotoStrip items={form.idProofs} urlOf={(k) => pgApi.fileUrl(pgId, k)} onChange={(idProofs) => set({ idProofs })} max={4} addLabel="Front / back" />
          <Text className="text-xs text-slate-400 mt-1.5 mb-4">Take a photo or pick from the gallery. Kept private: only you and this tenant can see it. For Aadhaar, a masked Aadhaar is safer.</Text>

          <SelectField label="Room & Bed" required value={form.bedId} options={bedOptions} onChange={chooseBed} placeholder="Choose a vacant bed" emptyText="No vacant beds. Add rooms first." />
          <DateField label="Joining Date" required value={form.joinDate} onChange={(joinDate) => set({ joinDate })} />

          <View className="flex-row" style={{ gap: 10 }}>
            <View className="flex-1"><Field label="Monthly Rent" required value={form.rent} onChangeText={(rent) => set({ rent: rent.replace(/[^\d]/g, '') })} keyboardType="number-pad" placeholder="₹" /></View>
            <View className="flex-1"><Field label="Security Deposit" value={form.deposit} onChangeText={(deposit) => set({ deposit: deposit.replace(/[^\d]/g, '') })} keyboardType="number-pad" placeholder="₹" /></View>
          </View>
          <SelectField label="Rent due on" value={form.dueDay} options={DUE_DAYS} onChange={(dueDay) => set({ dueDay })} />

          <SectionTitle>Emergency contact</SectionTitle>
          <Field label="Name" value={form.emergencyName} onChangeText={(emergencyName) => set({ emergencyName })} placeholder="e.g. Father / Mother" maxLength={80} />
          <Field label="Mobile" value={form.emergencyPhone} onChangeText={(emergencyPhone) => set({ emergencyPhone: emergencyPhone.replace(/[^\d]/g, '').slice(0, 10) })} keyboardType="phone-pad" />
          <Field label="Note" value={form.note} onChangeText={(note) => set({ note })} placeholder="Anything to remember (optional)" multiline maxLength={500} inputStyle={{ minHeight: 70, textAlignVertical: 'top' }} />
          {!editing ? <Text className="text-xs text-slate-400 text-center">The first month's rent is due on the joining date, then on the chosen day each month.</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <BottomBar><Button title={editing ? 'Save Changes' : 'Save Tenant'} onPress={save} loading={saving} /></BottomBar>
    </Screen>
  );
}
