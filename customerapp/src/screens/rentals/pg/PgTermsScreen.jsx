// The PG's terms and conditions, signed by both sides.
//   Owner (mode 'owner'): write and edit them, signing every new version with
//   a drawn signature; tenants on the app are told when they change. Shows
//   which tenants have signed, and a tenant can sign on the owner's phone.
//   Tenant (mode 'tenant'): read them and sign them (again, when they change)
//   with a live camera photo, as for the rental agreement.
//   Profile → My PG → Terms & Conditions.
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, RefreshControl } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { pgApi, myPgApi, errorText, dayLabel, timeLabel, uploadPrivatePhoto, uploadMyPgPhoto } from './pgApi';
import {
  Screen, Loading, Card, Button, BottomBar, Field, Empty, Label, Avatar, SectionTitle, SignaturePad, SignatureView,
  PrivateImage, PhotoViewer, NAVY, NAVY_LIGHT, GREEN, AMBER,
} from './components';
import { takeLivePhoto } from '../../../lib/imagePicker';

const SAMPLE = [
  '1. Rent is paid in advance on or before the due day every month. A late fee may apply after that.',
  '2. The security deposit is refunded when you leave, after adjusting any unpaid rent, charges or damage.',
  '3. Give the notice period agreed with the owner before leaving.',
  '4. Follow the gate timings. Tell the warden if you will be late or away for the night.',
  '5. Visitors are allowed only in common areas and at the allowed times. Guests staying overnight need the owner\'s permission and are charged as agreed.',
  '6. Smoking, alcohol, drugs and any illegal activity are not allowed on the premises.',
  '7. Keep your room and the shared areas clean. Do not damage furniture, walls or fittings; damage is charged.',
  '8. Switch off lights, fans and AC when you leave the room. Extra electricity may be charged.',
  '9. Keep your valuables safe. The PG is not responsible for lost or stolen belongings.',
  '10. Cooking, pets and heaters in rooms are not allowed unless the owner agrees.',
  '11. The owner may enter a room for maintenance or inspection after informing you.',
  '12. Breaking these terms may end your stay after a warning.',
].join('\n');

const when = (iso) => (iso ? `${dayLabel(iso)}, ${timeLabel(iso)}` : '');

// One signature (with the live photo taken then), or why there is none yet.
const SignBox = ({ title, sign, name, at, note, empty, photo, onPhoto }) => (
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
    {note ? <Text className="text-[11px] text-slate-400">{note}</Text> : null}
  </View>
);

// Full-screen signing: the terms to read, a live photo for a tenant, the
// pad, an "I agree" tick for a tenant, and Save. `onSubmit(sign, photoUri)`
// saves it (photoUri: null for the owner).
const SignTerms = ({ terms, who, intro, onSubmit, onCancel }) => {
  const tenant = who !== 'owner';
  const inPerson = who === 'in_person';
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
    if (tenant && !photo) return Alert.alert('Live photo', inPerson ? "Take the tenant's photo with the camera." : 'Take your photo with the camera.');
    if (!sign) return Alert.alert('Signature', 'Please sign in the box.');
    if (tenant && !agree) return Alert.alert('Please confirm', 'Tick that the terms have been read and are agreed to.');
    setBusy(true);
    try {
      await onSubmit(sign, tenant ? photo : null);
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView scrollEnabled={scroll} contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      {intro ? (
        <Card className="mb-4 flex-row items-center" style={{ backgroundColor: NAVY_LIGHT, borderColor: NAVY_LIGHT }}>
          <Ionicons name={who === 'in_person' ? 'phone-portrait-outline' : 'create-outline'} size={20} color={NAVY} />
          <Text className="flex-1 text-[13px] text-slate-700 ml-2">{intro}</Text>
        </Card>
      ) : null}
      <Label>Terms & Conditions</Label>
      <Card className="mb-4" style={{ maxHeight: 260 }}>
        <ScrollView nestedScrollEnabled><Text className="text-[13px] text-slate-700 leading-5">{terms}</Text></ScrollView>
      </Card>
      {tenant ? (
        <>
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
      <Label required>{who === 'owner' ? 'Your signature (owner)' : inPerson ? "Tenant's signature" : 'Your signature'}</Label>
      <SignaturePad onChange={setSign} onDrawing={(d) => setScroll(!d)} />
      {tenant ? (
        <TouchableOpacity onPress={() => setAgree(!agree)} className="flex-row items-center mt-4" activeOpacity={0.8}>
          <Ionicons name={agree ? 'checkbox' : 'square-outline'} size={22} color={NAVY} />
          <Text className="flex-1 ml-2 text-[13px] text-slate-700">I have read these terms and conditions and I agree to them.</Text>
        </TouchableOpacity>
      ) : null}
      <View className="flex-row mt-5" style={{ gap: 10 }}>
        <Button title="Cancel" variant="outline" className="flex-1" onPress={onCancel} />
        <Button title={tenant ? 'Sign & agree' : 'Sign & save'} icon="create-outline" className="flex-1" onPress={submit} loading={busy} />
      </View>
      <Text className="text-xs text-slate-400 mt-2 text-center">{tenant ? 'The signature, photo and time are saved with this version of the terms.' : 'The signature and the time are saved with this version of the terms.'}</Text>
    </ScrollView>
  );
};

export default function PgTermsScreen({ navigation, route }) {
  const { mode = 'owner', pgId, tenantId, canSign = true } = route.params;
  const owner = mode === 'owner';
  // Owner: { terms, termsUpdatedAt, termsOwnerSign, termsOwnerSignedAt, tenants }.
  // Tenant: { pg, me } from My PG.
  const [loaded, setLoaded] = useState(null);
  const [terms, setTerms] = useState('');
  const [signing, setSigning] = useState(null); // 'owner' | 'save' | 'me' | a tenant
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [viewing, setViewing] = useState(null); // a photo shown full screen

  // `initial`: also fill the editor (later loads keep the owner's typing).
  const load = useCallback(async (initial) => {
    try {
      if (owner) {
        const data = await pgApi.termsSignatures(pgId);
        setLoaded(data);
        if (initial) setTerms(data.terms || '');
      } else {
        setLoaded(await myPgApi.pg(tenantId));
      }
    } catch (e) {
      Alert.alert('Could not load', errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, [owner, pgId, tenantId]);

  // Loaded once (not on every focus), so the owner's typing is kept.
  useEffect(() => { load(true); }, [load]);

  if (!loaded) return <Screen title="Terms & Conditions" onBack={() => navigation.goBack()}><Loading /></Screen>;

  // -------------------------------------------------------------------------
  // Tenant
  // -------------------------------------------------------------------------
  if (!owner) {
    const { pg, me } = loaded;
    if (signing === 'me') {
      return (
        <Screen title="Sign the terms" onBack={() => setSigning(null)}>
          <SignTerms
            terms={pg.terms}
            who="tenant"
            intro="Read the terms, take your photo, then sign with your finger in the box."
            onCancel={() => setSigning(null)}
            onSubmit={async (sign, photoUri) => {
              const key = await uploadMyPgPhoto(tenantId, photoUri);
              await myPgApi.signTerms(tenantId, sign, key);
              setSigning(null);
              await load();
              Alert.alert('Signed', 'You have signed the terms and conditions. Your owner has been told.');
            }}
          />
        </Screen>
      );
    }
    const needsSign = !!pg.terms && !me.termsSigned && canSign;
    return (
      <Screen title="Terms & Conditions" onBack={() => navigation.goBack()}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}>
          {pg.terms ? (
            <>
              <Text className="text-[13px] text-slate-500">{pg.title}</Text>
              {pg.termsUpdatedAt ? <Text className="text-xs text-slate-400 mt-0.5">{`Last updated ${dayLabel(pg.termsUpdatedAt)}`}</Text> : null}
              {needsSign ? (
                <Card className="mt-3 flex-row items-center" style={{ backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }}>
                  <Ionicons name="create-outline" size={20} color={AMBER} />
                  <Text className="flex-1 text-[13px] text-amber-800 ml-2 font-semibold">
                    {me.termsSignedOlder ? 'The terms changed after you signed. Please read and sign them again.' : 'Please read these terms and sign them.'}
                  </Text>
                </Card>
              ) : null}
              <Card className="mt-3"><Text className="text-[14px] text-slate-700 leading-6">{pg.terms}</Text></Card>

              <SectionTitle>Signatures</SectionTitle>
              <Card>
                <View className="flex-row" style={{ gap: 12 }}>
                  <SignBox title="Owner" sign={pg.termsOwnerSign} name={pg.ownerName} at={pg.termsOwnerSignedAt} empty="Not signed by the owner yet" />
                  <SignBox
                    title="You"
                    sign={me.termsSign}
                    name={me.termsSigned ? me.name : null}
                    at={me.termsSignedAt}
                    note={me.termsSignedVia === 'in_person' ? "On the owner's phone" : null}
                    empty={me.termsSignedOlder ? 'Sign the new terms' : 'Not signed yet'}
                    photo={me.termsPhoto ? myPgApi.fileUrl(tenantId, me.termsPhoto) : null}
                    onPhoto={() => setViewing(myPgApi.fileUrl(tenantId, me.termsPhoto))}
                  />
                </View>
              </Card>
            </>
          ) : (
            <Empty icon="document-text-outline" title="No terms yet" body="Your PG owner has not added terms and conditions yet." />
          )}
        </ScrollView>
        {needsSign ? (
          <BottomBar>
            <Button title={me.termsSignedOlder ? 'Sign the new terms' : 'Sign the terms'} icon="create-outline" onPress={() => setSigning('me')} />
          </BottomBar>
        ) : null}
        {viewing ? <PhotoViewer uri={viewing} onClose={() => setViewing(null)} /> : null}
      </Screen>
    );
  }

  // -------------------------------------------------------------------------
  // Owner
  // -------------------------------------------------------------------------
  const changed = terms.trim() !== (loaded.terms || '').trim();

  const saveTerms = async (sign) => {
    const pg = await pgApi.updatePg(pgId, { terms, ...(sign ? { termsOwnerSign: sign } : {}) });
    setTerms(pg.terms || '');
    setSigning(null);
    await load(true);
    Alert.alert('Saved', pg.terms ? 'Your tenants can read and sign these terms in the app (Profile → My PG). Tenants on the app have been told.' : 'Terms removed.');
  };

  const save = () => {
    if (terms.trim()) return setSigning('save'); // every new version is signed
    Alert.alert('Remove the terms?', 'Tenants will no longer see any terms, and the signatures on them are kept only in their history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try { await saveTerms(null); } catch (e) { Alert.alert('Could not save', errorText(e)); } finally { setSaving(false); }
        },
      },
    ]);
  };

  if (signing === 'save' || signing === 'owner') {
    return (
      <Screen title="Sign the terms" onBack={() => setSigning(null)}>
        <SignTerms
          terms={signing === 'save' ? terms.trim() : loaded.terms}
          who="owner"
          intro={signing === 'save' ? 'Sign to save these terms. Tenants will be asked to sign the new version.' : 'Sign the terms as they are now.'}
          onCancel={() => setSigning(null)}
          onSubmit={async (sign) => {
            if (signing === 'save') return saveTerms(sign);
            await pgApi.updatePg(pgId, { termsOwnerSign: sign });
            setSigning(null);
            await load();
          }}
        />
      </Screen>
    );
  }

  if (signing && typeof signing === 'object') {
    const t = signing;
    return (
      <Screen title={`${t.name} signs`} onBack={() => setSigning(null)}>
        <SignTerms
          terms={loaded.terms}
          who="in_person"
          intro={`Hand your phone to ${t.name}. They read the terms, take their photo and sign below.`}
          onCancel={() => setSigning(null)}
          onSubmit={async (sign, photoUri) => {
            const key = await uploadPrivatePhoto(pgId, photoUri);
            await pgApi.tenantSignTerms(pgId, t.id, sign, key);
            setSigning(null);
            await load();
            Alert.alert('Signed', `${t.name} has signed the terms.`);
          }}
        />
      </Screen>
    );
  }

  const back = () => {
    if (!changed) return navigation.goBack();
    Alert.alert('Leave without saving?', 'Your changes to the terms will be lost.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => navigation.goBack() },
    ]);
  };

  const tenants = loaded.tenants || [];
  const signedCount = tenants.filter((t) => t.signed).length;

  return (
    <Screen title="Terms & Conditions" onBack={back}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={NAVY} />}
        >
          <Card className="mb-4 flex-row items-center" style={{ backgroundColor: NAVY_LIGHT, borderColor: NAVY_LIGHT }}>
            <Ionicons name="information-circle-outline" size={20} color={NAVY} />
            <Text className="flex-1 text-[13px] text-slate-700 ml-2">You sign every new version. Your tenants read and sign them in the app (Profile → My PG → Terms & Conditions), or on your phone.</Text>
          </Card>
          <View className="flex-row items-center justify-between mb-1.5">
            <Text className="text-[13px] font-semibold text-slate-700">{loaded.termsUpdatedAt ? `Last saved ${dayLabel(loaded.termsUpdatedAt)}` : 'Not saved yet'}</Text>
            <TouchableOpacity
              hitSlop={8}
              onPress={() => (terms.trim()
                ? Alert.alert('Replace with sample terms?', 'What you have written here will be replaced.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Replace', onPress: () => setTerms(SAMPLE) }])
                : setTerms(SAMPLE))}
            >
              <Text style={{ color: NAVY }} className="text-xs font-bold">Use sample terms</Text>
            </TouchableOpacity>
          </View>
          <Field
            value={terms}
            onChangeText={setTerms}
            multiline
            maxLength={10000}
            placeholder="Write your PG's terms, one per line. Or tap Use sample terms and change them."
            inputStyle={{ minHeight: 260, textAlignVertical: 'top' }}
          />
          <Text className="text-xs text-slate-400 -mt-2">{`${terms.length} / 10000`}</Text>

          {loaded.terms ? (
            <>
              <SectionTitle>Your signature</SectionTitle>
              <Card>
                {loaded.termsOwnerSign ? (
                  <SignBox title="Owner" sign={loaded.termsOwnerSign} at={loaded.termsOwnerSignedAt} />
                ) : (
                  <>
                    <Text className="text-[13px] text-slate-600">You have not signed the saved terms yet.</Text>
                    <Button title="Sign the terms" icon="create-outline" variant="outline" className="mt-3" onPress={() => setSigning('owner')} disabled={changed} />
                    {changed ? <Text className="text-[11px] text-slate-400 mt-1.5">Save your changes first; you sign while saving.</Text> : null}
                  </>
                )}
              </Card>

              <SectionTitle right={tenants.length ? <Text className="text-xs font-semibold text-slate-500">{`${signedCount} of ${tenants.length} signed`}</Text> : null}>Tenants</SectionTitle>
              {tenants.length ? tenants.map((t) => (
                <Card key={t.id} className="mb-2.5">
                  <View className="flex-row items-center">
                    <Avatar name={t.name} photo={t.photo} size={40} />
                    <View className="flex-1 ml-3">
                      <Text className="text-[14px] font-bold text-slate-800" numberOfLines={1}>{t.name}</Text>
                      <Text className="text-[11px] text-slate-500">{[t.roomNo ? `Room ${t.roomNo}` : null, t.bedLabel ? `Bed ${t.bedLabel}` : null, t.usingApp ? 'Using the app' : 'Not on the app'].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <View className="flex-row items-center">
                      <Ionicons name={t.signed ? 'checkmark-circle' : 'time-outline'} size={16} color={t.signed ? GREEN : AMBER} />
                      <Text className="text-xs font-bold ml-1" style={{ color: t.signed ? GREEN : AMBER }}>{t.signed ? 'Signed' : t.signedOlder ? 'Sign again' : 'Not signed'}</Text>
                    </View>
                  </View>
                  {t.signed ? (
                    <View className="mt-2.5 flex-row items-center">
                      <View style={{ width: 120 }} className="rounded-lg border border-slate-200 overflow-hidden"><SignatureView value={t.sign} /></View>
                      {t.signPhoto ? (
                        <TouchableOpacity onPress={() => setViewing(pgApi.fileUrl(pgId, t.signPhoto))} activeOpacity={0.8} className="ml-3" accessibilityLabel={`${t.name}'s photo when signing`}>
                          <PrivateImage uri={pgApi.fileUrl(pgId, t.signPhoto)} style={{ width: 44, height: 44, borderRadius: 22 }} />
                        </TouchableOpacity>
                      ) : null}
                      <Text className="flex-1 text-[11px] text-slate-400 ml-3">{`${when(t.signedAt)}${t.signedVia === 'in_person' ? '\nOn your phone' : '\nIn the app'}`}</Text>
                    </View>
                  ) : (
                    <Button title="Sign on this phone" icon="phone-portrait-outline" variant="outline" className="mt-2.5" onPress={() => setSigning(t)} disabled={changed} />
                  )}
                </Card>
              )) : <Text className="text-[13px] text-slate-500">No tenants staying now.</Text>}
            </>
          ) : null}
        </ScrollView>
        {viewing ? <PhotoViewer uri={viewing} onClose={() => setViewing(null)} /> : null}
        <BottomBar>
          <Button title={!changed ? 'Saved' : terms.trim() ? 'Sign & save terms' : 'Remove terms'} icon={terms.trim() ? 'create-outline' : 'trash-outline'} onPress={save} loading={saving} disabled={!changed} />
        </BottomBar>
      </KeyboardAvoidingView>
    </Screen>
  );
}
