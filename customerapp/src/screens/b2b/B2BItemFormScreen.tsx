import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, Switch } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { pickImages } from '../../lib/imagePicker';
import { resolveImageUrl, uploadImage } from '../../api/client';
import { b2bApi, B2BBusiness, B2BItem, b2bErrorMessage } from './b2bApi';
import { B, B2BHeader, PrimaryButton, Loading, Empty, ui } from './b2bUi';
import { B2BSelect, FieldLabel } from './B2BSelect';

const PRODUCT_UNITS = ['piece', 'box', 'kg', 'meter', 'litre', 'unit', 'set', 'pack'];
const SERVICE_UNITS = ['service', 'package', 'hour', 'day', 'month', 'visit', 'course', 'consultation'];

// Add or edit one product or service of the owner's business.
export default function B2BItemFormScreen({ navigation, route }: any) {
  const editing: B2BItem | undefined = route.params?.item;
  const insets = useSafeAreaInsets();

  const [businesses, setBusinesses] = useState<B2BBusiness[]>([]);
  const [loading, setLoading] = useState(!editing);
  const [businessId, setBusinessId] = useState<string>(editing?.b2bBusinessId || route.params?.businessId || '');
  const [type, setType] = useState<'product' | 'service'>(editing?.type || 'product');
  const [name, setName] = useState(editing?.name || '');
  const [description, setDescription] = useState(editing?.description || '');
  const [price, setPrice] = useState(editing?.price != null ? String(editing.price) : '');
  const [unit, setUnit] = useState(editing?.unit || '');
  const [moq, setMoq] = useState(editing?.moq != null ? String(editing.moq) : '');
  const [moqUnit, setMoqUnit] = useState(editing?.moqUnit || '');
  const [tag, setTag] = useState(editing?.tag || '');
  const [image, setImage] = useState<string | null>(editing?.images?.[0] || null);
  const [active, setActive] = useState(editing ? editing.active : true);
  const [saving, setSaving] = useState(false);

  // A new item needs to know which of the owner's businesses it belongs to.
  useEffect(() => {
    if (editing) return;
    b2bApi.myBusinesses()
      .then((rows) => {
        setBusinesses(rows);
        setBusinessId((current) => current || rows[0]?.id || '');
      })
      .catch((error) => console.warn('Failed to load my businesses:', error))
      .finally(() => setLoading(false));
  }, [editing]);

  // A new item for a business that offers only one kind starts as that kind.
  useEffect(() => {
    if (editing) return;
    const offers = businesses.find((b) => b.id === businessId)?.offers;
    const only = offers === 'products' ? 'product' : offers === 'services' ? 'service' : null;
    if (only && type !== only) {
      setType(only);
      setUnit('');
    }
  }, [businesses, businessId]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickPhoto = async () => {
    const uris = await pickImages({ multiple: false, quality: 0.8 });
    if (uris.length > 0) setImage(uris[0]);
  };

  const save = async () => {
    if (!name.trim()) {
      Alert.alert('Missing details', 'Please enter a name.');
      return;
    }
    if (!editing && !businessId) {
      Alert.alert('Missing details', 'Please choose a business.');
      return;
    }
    setSaving(true);
    try {
      const body = {
        type,
        name: name.trim(),
        description: description.trim(),
        // Blank price is allowed: the item shows as "Price on request".
        price: price.trim(),
        unit: unit.trim(),
        // MOQ only applies to products; clear it if the type was switched.
        moq: type === 'product' ? moq.trim() : '',
        moqUnit: type === 'product' ? moqUnit.trim() : '',
        tag: tag.trim(),
        images: image ? [await uploadImage(image)] : [],
        active,
      };
      if (editing) await b2bApi.updateItem(editing.id, body);
      else await b2bApi.createItem(businessId, body);
      navigation.goBack();
    } catch (error) {
      Alert.alert('Could not save', b2bErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const title = editing ? 'Edit Item' : 'Add Product / Service';
  if (loading) {
    return <View style={{ flex: 1, backgroundColor: B.page }}><B2BHeader title={title} onBack={() => navigation.goBack()} /><Loading /></View>;
  }
  if (!editing && businesses.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: B.page }}>
        <B2BHeader title={title} onBack={() => navigation.goBack()} />
        <Empty icon="Store" title="List a business first" subtitle="Products and services belong to a business listing." action={<PrimaryButton label="List your business" onPress={() => navigation.navigate('EditB2BBusiness')} />} />
      </View>
    );
  }

  const photoUri = image ? (image.startsWith('http') ? resolveImageUrl(image) : image) : null;
  const selectedBusiness = businesses.find((b) => b.id === businessId);
  // A business that offers only products (or only services) adds only that
  // kind; one that offers both, or has not said, chooses each time.
  const offers = selectedBusiness?.offers;
  const kinds: ('product' | 'service')[] = editing || !offers || offers === 'both' ? ['product', 'service'] : offers === 'products' ? ['product'] : ['service'];

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title={title} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
          {!editing && businesses.length > 1 ? (
            <>
              <FieldLabel label="Business" required />
              <B2BSelect
                value={selectedBusiness?.name || ''}
                options={businesses.map((b) => b.name)}
                title="Add to which business?"
                onChange={(label) => setBusinessId(businesses.find((b) => b.name === label)?.id || '')}
              />
            </>
          ) : null}

          {kinds.length > 1 ? <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 3, marginTop: 14 }}>
            {kinds.map((key) => {
              const on = type === key;
              return (
                <TouchableOpacity key={key} onPress={() => { setType(key); setUnit(''); }} activeOpacity={0.85} style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center', backgroundColor: on ? B.primary : 'transparent' }}>
                  <Text style={{ color: on ? '#fff' : B.muted, fontWeight: '700', fontSize: 13 }}>{key === 'product' ? 'Product' : 'Service'}</Text>
                </TouchableOpacity>
              );
            })}
          </View> : null}

          <FieldLabel label="Name" required />
          <TextInput value={name} onChangeText={setName} placeholder={type === 'product' ? 'e.g. Industrial Valves' : 'e.g. AC Installation Service'} placeholderTextColor={B.faint} style={ui.input} />

          <FieldLabel label="Short description" optional />
          <TextInput value={description} onChangeText={setDescription} placeholder={type === 'product' ? 'e.g. High quality steel valves' : 'e.g. Professional installation'} placeholderTextColor={B.faint} style={ui.input} />

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <FieldLabel label="Price (₹)" optional />
              <TextInput value={price} onChangeText={(t) => setPrice(t.replace(/[^0-9.]/g, ''))} placeholder="On request" placeholderTextColor={B.faint} keyboardType="numeric" style={ui.input} />
            </View>
            <View style={{ flex: 1 }}>
              <FieldLabel label="Per" optional />
              <B2BSelect value={unit} options={type === 'product' ? PRODUCT_UNITS : SERVICE_UNITS} placeholder="Unit" title="Price is per" onChange={setUnit} />
            </View>
          </View>

          {type === 'product' ? (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <FieldLabel label="Minimum order" optional />
                <TextInput value={moq} onChangeText={(t) => setMoq(t.replace(/[^0-9.]/g, ''))} placeholder="e.g. 10" placeholderTextColor={B.faint} keyboardType="numeric" style={ui.input} />
              </View>
              <View style={{ flex: 1 }}>
                <FieldLabel label="Order unit" optional />
                <TextInput value={moqUnit} onChangeText={setMoqUnit} placeholder="e.g. pieces" placeholderTextColor={B.faint} style={ui.input} />
              </View>
            </View>
          ) : null}

          <FieldLabel label="Tag" optional />
          <TextInput value={tag} onChangeText={setTag} placeholder={type === 'product' ? 'e.g. In Stock' : 'e.g. Available Today'} placeholderTextColor={B.faint} maxLength={30} style={ui.input} />

          <FieldLabel label="Photo" optional />
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={pickPhoto}
            style={{ height: 140, borderRadius: 12, borderWidth: 1, borderColor: B.border, borderStyle: photoUri ? 'solid' : 'dashed', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
          >
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
            ) : (
              <>
                <LucideIcon name="Camera" size={22} color={B.primary} />
                <Text style={{ color: B.primary, fontWeight: '700', fontSize: 13, marginTop: 5 }}>Add a photo</Text>
              </>
            )}
          </TouchableOpacity>
          {photoUri ? (
            <TouchableOpacity onPress={() => setImage(null)} hitSlop={8} style={{ marginTop: 6 }}>
              <Text style={{ color: B.red, fontWeight: '700', fontSize: 12.5 }}>Remove photo</Text>
            </TouchableOpacity>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 12, marginTop: 16 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: B.text, fontWeight: '700', fontSize: 13.5 }}>Visible to buyers</Text>
              <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }}>Turn off to hide it without deleting.</Text>
            </View>
            <Switch value={active} onValueChange={setActive} trackColor={{ true: B.primary, false: '#CBD5E1' }} thumbColor="#fff" />
          </View>
        </ScrollView>

        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: B.border }}>
          <PrimaryButton label={editing ? 'Save Changes' : 'Add to Listing'} onPress={save} loading={saving} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
