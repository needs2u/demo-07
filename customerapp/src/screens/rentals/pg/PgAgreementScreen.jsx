// Rental agreement between the PG owner and a tenant.
//   Owner (mode 'owner'): write one from a ready template (filled with the
//   tenant's rent and deposit), sign it on the screen and send it; edit it
//   until the tenant signs, attach photos of a signed paper copy, replace it
//   with a new one later. A tenant not on the app can sign on the owner's
//   phone, in person.
//   Tenant (mode 'tenant'): read it and accept by typing their full name,
//   signing on the screen and taking a live photo.
// Both can share it as a PDF (with both signatures and the photo). Earlier
// agreements stay as a record.
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, RefreshControl, KeyboardAvoidingView, Platform } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { pgApi, myPgApi, errorText, inr, dayLabel, timeLabel, uploadPrivatePhoto, uploadMyPgPhoto } from './pgApi';
import { Screen, Loading, Card, Button, BottomBar, Field, DateField, StatusPill, InfoRow, PhotoStrip, Empty, Label, PrivateImage, PhotoViewer, SignaturePad, SignatureView, NAVY, NAVY_LIGHT, GREEN, AMBER, RED } from './components';
import { shareAgreementPdf } from './pgPrint';
import { takeLivePhoto } from '../../../lib/imagePicker';

const when = (iso) => (iso ? `${dayLabel(iso)}, ${timeLabel(iso)}` : '');

// One signer's box in the agreement: their drawn signature, name and time.
const SignBox = ({ title, sign, name, at, photo, onPhoto, empty }) => (
  <View className="flex-1">
    <Text className="text-[12px] font-bold text-slate-500 uppercase">{title}</Text>
    <View className="mt-1.5 rounded-xl border border-slate-200 overflow-hidden">
      {sign ? <SignatureView value={sign} /> : (
        <View style={{ aspectRatio: 2.5 }} className="items-center justify-center bg-slate-50">
          <Text className="text-xs text-slate-400 text-center px-2">{empty}</Text>
        </View>
      )}
    </View>
    {photo ? (
      <TouchableOpacity onPress={onPhoto} className="flex-row items-center mt-2" activeOpacity={0.8}>
        <PrivateImage uri={photo} style={{ width: 40, height: 40, borderRadius: 20 }} />
        <Text className="text-[11px] text-slate-500 ml-2 flex-1">Live photo when signing</Text>
      </TouchableOpacity>
    ) : null}
    {name ? <Text className="text-[13px] font-semibold text-slate-800 mt-1.5" numberOfLines={1}>{name}</Text> : null}
    {at ? <Text className="text-[11px] text-slate-400">{when(at)}</Text> : null}
  </View>
);

// Full-screen signing.
//   who 'owner': the owner signs (an agreement from before signatures).
//   who 'tenant': the tenant types their name, takes a live photo and signs:
//   on their own phone (mode 'tenant') or on the owner's (mode 'owner').
const SignView = ({ who, mode, pgId, tenantId, agreement, tenantName, onDone, onCancel }) => {
  const tenant = who === 'tenant';
  const inPerson = tenant && mode === 'owner';
  const [name, setName] = useState(tenantName || '');
  const [photo, setPhoto] = useState(null);
  const [sign, setSign] = useState('');
  const [agree, setAgree] = useState(false);
  const [scroll, setScroll] = useState(true);
  const [busy, setBusy] = useState(false);

  const shoot = async () => {
    const uri = await takeLivePhoto();
    if (uri) setPhoto(uri);
  };

  const submit = async () => {
    if (tenant) {
      if (!name.trim()) return Alert.alert('Full name', inPerson ? "Type the tenant's full name." : 'Type your full name.');
      if (!photo) return Alert.alert('Live photo', inPerson ? "Take the tenant's photo with the camera." : 'Take your photo with the camera.');
    }
    if (!sign) return Alert.alert('Signature', 'Please sign in the box.');
    if (tenant && !agree) return Alert.alert('Please confirm', inPerson ? 'The tenant must tick that they have read and agree to the agreement.' : 'Tick that you have read and agree to the agreement.');
    setBusy(true);
    try {
      if (!tenant) {
        await pgApi.updateAgreement(pgId, agreement.id, { ownerSign: sign });
      } else if (inPerson) {
        const key = await uploadPrivatePhoto(pgId, photo);
        await pgApi.tenantSignAgreement(pgId, agreement.id, { name: name.trim(), sign, photo: key });
      } else {
        const key = await uploadMyPgPhoto(tenantId, photo);
        await myPgApi.acceptAgreement(tenantId, agreement.id, { name: name.trim(), sign, photo: key });
      }
      onDone();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView scrollEnabled={scroll} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        {inPerson ? (
          <Card className="mb-4 flex-row items-center" style={{ backgroundColor: NAVY_LIGHT, borderColor: NAVY_LIGHT }}>
            <Ionicons name="phone-portrait-outline" size={20} color={NAVY} />
            <Text className="flex-1 text-[13px] text-slate-700 ml-2">{`Hand your phone to ${tenantName}. They type their name, take a photo and sign below.`}</Text>
          </Card>
        ) : null}

        {tenant ? (
          <>
            <Field label={inPerson ? "Tenant's full name" : 'Your full name'} required value={name} onChangeText={setName} placeholder="Full name" maxLength={80} />
            <Label required>{inPerson ? "Tenant's live photo" : 'Your live photo'}</Label>
            <View className="flex-row items-center mb-4">
              {photo ? (
                <Image source={{ uri: photo }} style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: '#E2E8F0' }} contentFit="cover" />
              ) : (
                <View className="items-center justify-center bg-slate-100" style={{ width: 84, height: 84, borderRadius: 42 }}>
                  <Ionicons name="person-outline" size={34} color="#94A3B8" />
                </View>
              )}
              <View className="flex-1 ml-3">
                <Button title={photo ? 'Retake photo' : 'Take photo'} icon="camera-outline" variant="outline" onPress={shoot} />
                <Text className="text-[11px] text-slate-400 mt-1.5">Taken with the camera now (not from the gallery). Kept private: only the owner and the tenant see it.</Text>
              </View>
            </View>
          </>
        ) : null}

        <Label required>{tenant ? (inPerson ? "Tenant's signature" : 'Your signature') : 'Your signature (owner)'}</Label>
        <SignaturePad onChange={setSign} onDrawing={(d) => setScroll(!d)} />

        {tenant ? (
          <TouchableOpacity onPress={() => setAgree(!agree)} className="flex-row items-center mt-4" activeOpacity={0.8}>
            <Ionicons name={agree ? 'checkbox' : 'square-outline'} size={22} color={NAVY} />
            <Text className="flex-1 ml-2 text-[13px] text-slate-700">I have read this rental agreement and I agree to it.</Text>
          </TouchableOpacity>
        ) : null}

        <View className="flex-row mt-5" style={{ gap: 10 }}>
          <Button title="Cancel" variant="outline" className="flex-1" onPress={onCancel} />
          <Button title={tenant ? 'Sign & accept' : 'Save signature'} icon="create-outline" className="flex-1" onPress={submit} loading={busy} />
        </View>
        <Text className="text-xs text-slate-400 mt-2 text-center">
          {tenant ? 'The name, signature, photo and time are saved as the acceptance. It cannot be changed after.' : 'Your signature and the time are saved on the agreement.'}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const templateTerms = ({ rent, deposit, dueDay, noticeDays, lockInMonths }) => [
  `1. The tenant pays a monthly rent of ${inr(rent)} on or before day ${dueDay} of every month.`,
  `2. A refundable security deposit of ${inr(deposit)} is paid at joining. It is returned when the tenant leaves, after adjusting any unpaid rent, charges or damage.`,
  `3. The tenant gives at least ${noticeDays} days' notice before leaving.${Number(lockInMonths) ? ` There is a lock-in of ${lockInMonths} months; leaving earlier may mean the deposit is not refunded in full.` : ''}`,
  '4. Electricity, food, laundry and other extra charges, if any, are billed separately as agreed.',
  '5. The tenant keeps the room and shared areas clean, does not damage the property, and follows the PG timings and rules.',
  '6. Smoking, alcohol, drugs and any illegal activity are not allowed on the premises.',
  '7. Visitors are allowed only in common areas and only at the allowed times.',
  '8. The owner may enter the room for maintenance or inspection after informing the tenant.',
  '9. The tenant is responsible for their own belongings.',
  '10. Either side may end this agreement by giving the notice above.',
].join('\n');

const num = (v) => String(v ?? '').replace(/[^\d.]/g, '');

// The owner's form for a new agreement, or one not accepted yet.
const AgreementForm = ({ pgId, data, editing, onDone, onCancel }) => {
  const t = data.tenant;
  const base = editing || { startDate: t.joinDate, endDate: null, rent: t.rent, deposit: t.deposit, dueDay: t.dueDay, noticeDays: data.pg.noticeDays ?? 30, lockInMonths: 0, documents: [] };
  const [f, setF] = useState({
    startDate: base.startDate, endDate: base.endDate, rent: String(base.rent), deposit: String(base.deposit), dueDay: String(base.dueDay),
    noticeDays: String(base.noticeDays), lockInMonths: String(base.lockInMonths), photos: base.documents,
    terms: editing ? editing.terms : templateTerms(base),
  });
  const [busy, setBusy] = useState(false);
  // The owner's signature: kept when editing unless they sign again.
  const [sign, setSign] = useState('');
  const [resign, setResign] = useState(!editing?.ownerSign);
  const [scroll, setScroll] = useState(true);
  const set = (p) => setF((x) => ({ ...x, ...p }));

  const save = async () => {
    if (!Number(f.rent)) return Alert.alert('Monthly rent', 'Please enter the monthly rent.');
    const dueDay = Number(f.dueDay);
    if (!(dueDay >= 1 && dueDay <= 28)) return Alert.alert('Rent due day', 'Choose a day between 1 and 28.');
    if (!f.terms.trim()) return Alert.alert('Terms', 'Please write the terms.');
    if (resign && !sign) return Alert.alert('Your signature', 'Please sign in the box as the owner.');
    setBusy(true);
    try {
      const documents = [];
      for (const p of f.photos) documents.push(/^(file|content|ph):/.test(p) ? await uploadPrivatePhoto(pgId, p) : p);
      const body = {
        startDate: f.startDate, endDate: f.endDate || null, rent: Number(f.rent), deposit: Number(f.deposit || 0), dueDay,
        noticeDays: Number(f.noticeDays || 0), lockInMonths: Number(f.lockInMonths || 0), terms: f.terms, documents,
        ...(resign ? { ownerSign: sign } : {}),
      };
      if (editing) await pgApi.updateAgreement(pgId, editing.id, body);
      else await pgApi.createAgreement(pgId, t.id, body);
      onDone();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView scrollEnabled={scroll} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <Card className="mb-4 flex-row items-center" style={{ backgroundColor: NAVY_LIGHT, borderColor: NAVY_LIGHT }}>
          <Ionicons name="information-circle-outline" size={20} color={NAVY} />
          <Text className="flex-1 text-[13px] text-slate-700 ml-2">{t.linkedAccount ? `${t.name} gets it in the app (Profile → My PG) to sign with a live photo.` : `${t.name} is not on the app yet. After sending, they can sign on your phone (Tenant signs on this phone), or invite them to the app.`}</Text>
        </Card>
        <View className="flex-row" style={{ gap: 10 }}>
          <DateField className="flex-1 mb-4" label="Starts" required value={f.startDate} onChange={(startDate) => set({ startDate })} minDate={t.joinDate} />
          <DateField className="flex-1 mb-4" label="Ends (optional)" value={f.endDate} onChange={(endDate) => set({ endDate })} minDate={f.startDate} placeholder="Until notice" />
        </View>
        {f.endDate ? <TouchableOpacity onPress={() => set({ endDate: null })} className="-mt-2 mb-3"><Text style={{ color: NAVY }} className="text-xs font-bold">Remove end date</Text></TouchableOpacity> : null}
        <View className="flex-row" style={{ gap: 10 }}>
          <Field className="flex-1 mb-4" label="Monthly rent (₹)" required value={f.rent} onChangeText={(v) => set({ rent: num(v) })} keyboardType="decimal-pad" />
          <Field className="flex-1 mb-4" label="Deposit (₹)" value={f.deposit} onChangeText={(v) => set({ deposit: num(v) })} keyboardType="decimal-pad" />
        </View>
        <View className="flex-row" style={{ gap: 10 }}>
          <Field className="flex-1 mb-4" label="Due day" value={f.dueDay} onChangeText={(v) => set({ dueDay: num(v).slice(0, 2) })} keyboardType="number-pad" />
          <Field className="flex-1 mb-4" label="Notice (days)" value={f.noticeDays} onChangeText={(v) => set({ noticeDays: num(v).slice(0, 3) })} keyboardType="number-pad" />
          <Field className="flex-1 mb-4" label="Lock-in (months)" value={f.lockInMonths} onChangeText={(v) => set({ lockInMonths: num(v).slice(0, 2) })} keyboardType="number-pad" />
        </View>
        <View className="flex-row items-center justify-between mb-1.5">
          <Label required>Terms and conditions</Label>
          <TouchableOpacity onPress={() => set({ terms: templateTerms({ rent: f.rent, deposit: f.deposit || 0, dueDay: f.dueDay, noticeDays: f.noticeDays || 0, lockInMonths: f.lockInMonths }) })} hitSlop={8}>
            <Text style={{ color: NAVY }} className="text-xs font-bold">Refill from template</Text>
          </TouchableOpacity>
        </View>
        <Field className="mb-4" value={f.terms} onChangeText={(terms) => set({ terms })} multiline maxLength={8000} inputStyle={{ minHeight: 220, textAlignVertical: 'top' }} />
        <Label>Photos of a signed paper copy (optional)</Label>
        <PhotoStrip items={f.photos} urlOf={(k) => pgApi.fileUrl(pgId, k)} onChange={(photos) => set({ photos })} addLabel="Add page" />
        <Text className="text-xs text-slate-400 mt-1.5 mb-4">Kept private: only you and this tenant can see them.</Text>
        <View className="flex-row items-center justify-between mb-1.5">
          <Label required>Your signature (owner)</Label>
          {editing?.ownerSign && resign ? (
            <TouchableOpacity onPress={() => { setResign(false); setSign(''); }} hitSlop={8}><Text style={{ color: NAVY }} className="text-xs font-bold">Keep earlier signature</Text></TouchableOpacity>
          ) : null}
        </View>
        {resign ? (
          <SignaturePad onChange={setSign} onDrawing={(d) => setScroll(!d)} style={{ marginBottom: 16 }} />
        ) : (
          <View className="mb-4">
            <View className="rounded-xl border border-slate-200 overflow-hidden"><SignatureView value={editing.ownerSign} /></View>
            <TouchableOpacity onPress={() => setResign(true)} className="mt-1.5" hitSlop={8}><Text style={{ color: NAVY }} className="text-xs font-bold">Sign again</Text></TouchableOpacity>
          </View>
        )}
        <View className="flex-row" style={{ gap: 10 }}>
          <Button title="Cancel" variant="outline" className="flex-1" onPress={onCancel} />
          <Button title={editing ? 'Save changes' : 'Send to tenant'} className="flex-1" onPress={save} loading={busy} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default function PgAgreementScreen({ navigation, route }) {
  const { mode = 'owner', pgId, tenantId } = route.params;
  const owner = mode === 'owner';
  const [data, setData] = useState(null);
  const [shownId, setShownId] = useState(null);
  const [form, setForm] = useState(null); // null | 'new' | agreement being edited
  const [refreshing, setRefreshing] = useState(false);
  const [signing, setSigning] = useState(null); // null | 'tenant' | 'owner'
  const [viewing, setViewing] = useState(null); // a photo shown full screen
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState(null); // owner editing photos of an accepted one

  const load = useCallback(async () => {
    try {
      setData(await (owner ? pgApi.agreements(pgId, tenantId) : myPgApi.agreements(tenantId)));
    } catch (e) {
      Alert.alert('Could not load', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [owner, pgId, tenantId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!data) return <Screen title="Rental Agreement" onBack={() => navigation.goBack()}><Loading /></Screen>;

  if (form) {
    return (
      <Screen title={form === 'new' ? 'New Agreement' : 'Edit Agreement'} onBack={() => setForm(null)}>
        <AgreementForm pgId={pgId} data={data} editing={form === 'new' ? null : form} onCancel={() => setForm(null)} onDone={() => { setForm(null); setShownId(null); load(); }} />
      </Screen>
    );
  }

  const list = data.agreements;
  const a = list.find((x) => x.id === shownId) || list[0];
  const latest = a && a.id === list[0]?.id;
  const urlOf = (k) => (owner ? pgApi.fileUrl(pgId, k) : myPgApi.fileUrl(tenantId, k));
  const canWrite = owner && data.tenant.status !== 'exited';

  if (signing && a) {
    return (
      <Screen title={signing === 'owner' ? 'Sign as owner' : 'Sign agreement'} onBack={() => setSigning(null)}>
        <SignView
          who={signing}
          mode={mode}
          pgId={pgId}
          tenantId={tenantId}
          agreement={a}
          tenantName={data.tenant.name}
          onCancel={() => setSigning(null)}
          onDone={() => {
            const who = signing;
            setSigning(null);
            load();
            if (who === 'tenant') Alert.alert('Agreement signed', owner ? `${data.tenant.name} has signed the agreement.` : 'Your owner has been told. You can share the PDF any time.');
          }}
        />
      </Screen>
    );
  }

  const remove = () => Alert.alert('Delete this agreement?', 'The tenant has not accepted it yet.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { try { await pgApi.deleteAgreement(pgId, a.id); setShownId(null); load(); } catch (e) { Alert.alert('Could not delete', errorText(e)); } } },
  ]);

  const savePhotos = async () => {
    setBusy(true);
    try {
      const documents = [];
      for (const p of photos) documents.push(/^(file|content|ph):/.test(p) ? await uploadPrivatePhoto(pgId, p) : p);
      await pgApi.updateAgreement(pgId, a.id, { documents });
      setPhotos(null);
      load();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const pdf = a ? (
    <TouchableOpacity onPress={() => shareAgreementPdf({ pg: data.pg, tenant: data.tenant, agreement: a, photoUrl: a.tenantPhoto ? urlOf(a.tenantPhoto) : null })} hitSlop={10} accessibilityLabel="Share as PDF">
      <Ionicons name="share-outline" size={22} color={NAVY} />
    </TouchableOpacity>
  ) : null;

  const waiting = a?.status === 'sent';

  return (
    <Screen title="Rental Agreement" onBack={() => navigation.goBack()} right={pdf}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
        {!a ? (
          <Empty
            icon="document-text-outline"
            title="No agreement yet"
            body={owner ? `Write a rental agreement for ${data.tenant.name}. It is filled in from their rent and deposit; change anything you need.` : 'Your PG owner has not shared a rental agreement yet.'}
            action={canWrite ? <Button title="Create agreement" icon="create-outline" onPress={() => setForm('new')} /> : null}
          />
        ) : (
          <>
            <Card style={waiting ? { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' } : { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }} className="flex-row items-center">
              <Ionicons name={waiting ? 'time-outline' : 'checkmark-done-circle'} size={24} color={waiting ? AMBER : GREEN} />
              <Text className="flex-1 ml-2.5 text-[13px] text-slate-700">
                {waiting
                  ? owner ? `Waiting for ${data.tenant.name} to sign.` : 'Please read the agreement below, then sign it with a live photo.'
                  : `${a.tenantSign ? 'Signed' : 'Accepted'} by ${a.acceptedName} on ${dayLabel(a.acceptedAt)}${a.acceptedVia === 'in_person' ? ' (on the owner\'s phone)' : ''}.`}
              </Text>
            </Card>
            {!latest ? <Text className="text-xs text-slate-500 mt-2">This is an earlier agreement.</Text> : null}

            <Card className="mt-3">
              <Text className="text-[13px] text-slate-500">{data.pg.title}</Text>
              <Text className="text-[17px] font-extrabold text-slate-800 mt-0.5">{`${data.tenant.name}${data.tenant.roomNo ? ` · Room ${data.tenant.roomNo}${data.tenant.bedLabel ? `, Bed ${data.tenant.bedLabel}` : ''}` : ''}`}</Text>
              <View className="mt-2">
                <InfoRow label="Period" value={`${dayLabel(a.startDate)} – ${a.endDate ? dayLabel(a.endDate) : 'until notice'}`} />
                <InfoRow label="Monthly rent" value={inr(a.rent)} />
                <InfoRow label="Security deposit" value={inr(a.deposit)} />
                <InfoRow label="Rent due on" value={`Day ${a.dueDay} of the month`} />
                <InfoRow label="Notice period" value={`${a.noticeDays} days`} />
                <InfoRow label="Lock-in" value={a.lockInMonths ? `${a.lockInMonths} months` : 'None'} />
              </View>
            </Card>

            <Text className="text-[15px] font-bold text-slate-800 mt-5 mb-2">Terms and conditions</Text>
            <Card><Text className="text-[14px] text-slate-700 leading-6">{a.terms}</Text></Card>

            <Text className="text-[15px] font-bold text-slate-800 mt-5 mb-2">Signatures</Text>
            <Card>
              <View className="flex-row" style={{ gap: 14 }}>
                <SignBox title="Owner" sign={a.ownerSign} name={data.pg.ownerName} at={a.ownerSignedAt} empty="Not signed by the owner" />
                <SignBox
                  title="Tenant"
                  sign={a.tenantSign}
                  name={a.status === 'accepted' ? a.acceptedName : null}
                  at={a.status === 'accepted' ? a.acceptedAt : null}
                  photo={a.tenantPhoto ? urlOf(a.tenantPhoto) : null}
                  onPhoto={() => setViewing(urlOf(a.tenantPhoto))}
                  empty={a.status === 'accepted' ? 'Accepted by typing the name (before signatures)' : 'Waiting for the tenant'}
                />
              </View>
              {owner && latest && !a.ownerSign && data.tenant.status !== 'exited' ? (
                <Button title="Sign as owner" icon="create-outline" variant="outline" className="mt-3" onPress={() => setSigning('owner')} />
              ) : null}
            </Card>

            {photos ? (
              <>
                <Text className="text-[15px] font-bold text-slate-800 mt-5 mb-2">Signed copy</Text>
                <PhotoStrip items={photos} urlOf={urlOf} onChange={setPhotos} addLabel="Add page" />
                <View className="flex-row mt-3" style={{ gap: 10 }}>
                  <Button title="Cancel" variant="outline" className="flex-1" onPress={() => setPhotos(null)} />
                  <Button title="Save photos" className="flex-1" onPress={savePhotos} loading={busy} />
                </View>
              </>
            ) : a.documents.length ? (
              <>
                <Text className="text-[15px] font-bold text-slate-800 mt-5 mb-2">Signed copy</Text>
                <PhotoStrip items={a.documents} urlOf={urlOf} />
              </>
            ) : null}

            {owner && latest && !photos ? (
              <View className="mt-5" style={{ gap: 10 }}>
                {waiting && canWrite ? (
                  <Button title="Tenant signs on this phone" icon="phone-portrait-outline" onPress={() => setSigning('tenant')} />
                ) : null}
                {waiting && canWrite ? (
                  <View className="flex-row" style={{ gap: 10 }}>
                    <Button title="Edit" icon="create-outline" variant="outline" className="flex-1" onPress={() => setForm(a)} />
                    <Button title="Delete" icon="trash-outline" variant="danger" className="flex-1" onPress={remove} />
                  </View>
                ) : null}
                {!waiting ? <Button title={a.documents.length ? 'Change signed copy photos' : 'Add signed copy photos'} icon="camera-outline" variant="outline" onPress={() => setPhotos(a.documents)} /> : null}
                {canWrite ? <Button title="Make a new agreement" icon="add-circle-outline" variant="outline" onPress={() => setForm('new')} /> : null}
              </View>
            ) : null}

            {list.length > 1 ? (
              <>
                <Text className="text-[15px] font-bold text-slate-800 mt-6 mb-2">All agreements</Text>
                {list.map((x, i) => (
                  <Card key={x.id} className="mb-2 flex-row items-center py-3" onPress={() => setShownId(x.id)} style={x.id === a.id ? { borderColor: NAVY } : undefined}>
                    <View className="flex-1">
                      <Text className="text-[14px] font-bold text-slate-800">{`${dayLabel(x.startDate)} – ${x.endDate ? dayLabel(x.endDate) : 'until notice'}`}</Text>
                      <Text className="text-xs text-slate-500 mt-0.5">{`${inr(x.rent)} a month${i === 0 ? ' · latest' : ''}`}</Text>
                    </View>
                    <StatusPill status={x.status === 'accepted' ? 'resolved' : 'pending'} label={x.status === 'accepted' ? 'Signed' : 'Waiting'} />
                  </Card>
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      {!owner && waiting && latest ? (
        <BottomBar>
          <Button title="Sign & accept agreement" icon="create-outline" onPress={() => setSigning('tenant')} />
        </BottomBar>
      ) : null}

      {viewing ? <PhotoViewer uri={viewing} onClose={() => setViewing(null)} /> : null}
    </Screen>
  );
}
