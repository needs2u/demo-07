import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, ScrollView, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { pickImages } from '../../lib/imagePicker';
import { uploadImage } from '../../api/client';
import { b2bApi, B2BOffers } from './b2bApi';
import { B, PrimaryButton, inr, ui } from './b2bUi';
import { B2BSelect, FieldLabel } from './B2BSelect';

// Products and services entered while a business is being registered. The
// business does not exist yet at that point, so they are held here and
// saved right after it is created.
export interface B2BItemDraft {
  key: string;
  type: 'product' | 'service';
  name: string;
  description: string;
  price: string;
  unit: string;
  moq: string;
  moqUnit: string;
  tag: string;
  image: string | null; // local file, uploaded on save
}

const PRODUCT_UNITS = ['piece', 'box', 'kg', 'meter', 'litre', 'unit', 'set', 'pack'];
const SERVICE_UNITS = ['service', 'package', 'hour', 'day', 'month', 'visit', 'course', 'consultation'];

const blankDraft = (type: 'product' | 'service' = 'product'): B2BItemDraft => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  type, name: '', description: '', price: '', unit: '', moq: '', moqUnit: '', tag: '', image: null,
});

// Saves every draft to the newly created business. Returns the names that
// could not be saved, so the caller can tell the owner exactly which ones.
export const saveItemDrafts = async (businessId: string, drafts: B2BItemDraft[]): Promise<string[]> => {
  const failed: string[] = [];
  for (const draft of drafts) {
    try {
      await b2bApi.createItem(businessId, {
        type: draft.type,
        name: draft.name.trim(),
        description: draft.description.trim(),
        price: draft.price.trim(),
        unit: draft.unit.trim(),
        moq: draft.type === 'product' ? draft.moq.trim() : '',
        moqUnit: draft.type === 'product' ? draft.moqUnit.trim() : '',
        tag: draft.tag.trim(),
        images: draft.image ? [await uploadImage(draft.image)] : [],
        active: true,
      });
    } catch (error: any) {
      console.warn('Failed to save B2B item draft:', error);
      // With the server's reason, so a failure can be told apart and fixed.
      const reason = error?.response?.data?.error || error?.response?.data?.message || error?.message;
      failed.push(reason ? `${draft.name.trim()} (${String(reason).slice(0, 120)})` : draft.name.trim());
    }
  }
  return failed;
};

export const B2BItemDrafts: React.FC<{
  value: B2BItemDraft[];
  onChange: (value: B2BItemDraft[]) => void;
  // What the business offers: only products, only services, or both kinds.
  offers?: B2BOffers | null;
}> = ({ value, onChange, offers = 'both' }) => {
  const kinds: ('product' | 'service')[] = offers === 'products' ? ['product'] : offers === 'services' ? ['service'] : ['product', 'service'];
  const what = offers === 'products' ? 'Products' : offers === 'services' ? 'Services' : 'Products & Services';
  const one = offers === 'products' ? 'a product' : offers === 'services' ? 'a service' : 'a product or service';
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<B2BItemDraft | null>(null);

  const set = (patch: Partial<B2BItemDraft>) => setEditing((draft) => (draft ? { ...draft, ...patch } : draft));

  const commit = () => {
    if (!editing) return;
    if (!editing.name.trim()) {
      Alert.alert('Missing details', 'Please enter a name.');
      return;
    }
    const exists = value.some((draft) => draft.key === editing.key);
    onChange(exists ? value.map((draft) => (draft.key === editing.key ? editing : draft)) : [...value, editing]);
    setEditing(null);
  };

  const pickPhoto = async () => {
    const uris = await pickImages({ multiple: false, quality: 0.8 });
    if (uris.length > 0) set({ image: uris[0] });
  };

  return (
    <View style={{ marginTop: 6 }}>
      <FieldLabel label={what} optional />
      <Text style={{ color: B.faint, fontSize: 11.5, marginBottom: 8 }}>
        {offers === 'services' ? 'Add the services you offer' : offers === 'products' ? 'Add what you sell' : 'Add what you sell or offer'}, so buyers can request a quote for it. You can add more later from your dashboard.
      </Text>

      {value.map((draft) => (
        <View key={draft.key} style={[ui.card, { flexDirection: 'row', alignItems: 'center', padding: 10, marginBottom: 8 }]}>
          {draft.image ? (
            <Image source={{ uri: draft.image }} style={{ width: 46, height: 46, borderRadius: 10 }} contentFit="cover" />
          ) : (
            <View style={{ width: 46, height: 46, borderRadius: 10, backgroundColor: B.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <LucideIcon name={draft.type === 'service' ? 'Wrench' : 'Package'} size={20} color={B.primary} />
            </View>
          )}
          <TouchableOpacity style={{ flex: 1, minWidth: 0, marginLeft: 10 }} onPress={() => setEditing(draft)}>
            <Text style={{ color: B.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{draft.name}</Text>
            <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }} numberOfLines={1}>
              {draft.type === 'product' ? 'Product' : 'Service'} · {draft.price ? `${inr(Number(draft.price))}${draft.unit ? ` / ${draft.unit}` : ''}` : 'Price on request'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => onChange(value.filter((d) => d.key !== draft.key))} hitSlop={10} style={{ marginLeft: 8 }}>
            <LucideIcon name="Trash2" size={16} color={B.red} />
          </TouchableOpacity>
        </View>
      ))}

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => setEditing(blankDraft(kinds[0]))}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: B.primary, borderStyle: 'dashed', borderRadius: 10, backgroundColor: '#fff', paddingVertical: 12 }}
      >
        <LucideIcon name="Plus" size={16} color={B.primary} />
        <Text style={{ color: B.primary, fontWeight: '700', fontSize: 13.5, marginLeft: 6 }}>{`Add ${one}`}</Text>
      </TouchableOpacity>

      <Modal visible={!!editing} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '88%', paddingBottom: insets.bottom + 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingBottom: 8 }}>
              <Text style={{ flex: 1, color: B.text, fontWeight: '800', fontSize: 16 }}>{kinds.length > 1 ? 'Product or service' : kinds[0] === 'service' ? 'Service' : 'Product'}</Text>
              <TouchableOpacity onPress={() => setEditing(null)} hitSlop={10}><LucideIcon name="X" size={20} color={B.muted} /></TouchableOpacity>
            </View>
            {editing ? (
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}>
                {kinds.length > 1 ? <View style={{ flexDirection: 'row', backgroundColor: B.bg, borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 3 }}>
                  {kinds.map((key) => {
                    const on = editing.type === key;
                    return (
                      <TouchableOpacity key={key} onPress={() => set({ type: key, unit: '' })} activeOpacity={0.85} style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center', backgroundColor: on ? B.primary : 'transparent' }}>
                        <Text style={{ color: on ? '#fff' : B.muted, fontWeight: '700', fontSize: 13 }}>{key === 'product' ? 'Product' : 'Service'}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View> : null}

                <FieldLabel label="Name" required />
                <TextInput value={editing.name} onChangeText={(name) => set({ name })} placeholder={editing.type === 'product' ? 'e.g. Industrial Valves' : 'e.g. AC Installation Service'} placeholderTextColor={B.faint} style={ui.input} />

                <FieldLabel label="Short description" optional />
                <TextInput value={editing.description} onChangeText={(description) => set({ description })} placeholder="e.g. High quality steel valves" placeholderTextColor={B.faint} style={ui.input} />

                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <FieldLabel label="Price (₹)" optional />
                    <TextInput value={editing.price} onChangeText={(t) => set({ price: t.replace(/[^0-9.]/g, '') })} placeholder="On request" placeholderTextColor={B.faint} keyboardType="numeric" style={ui.input} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FieldLabel label="Per" optional />
                    <B2BSelect value={editing.unit} options={editing.type === 'product' ? PRODUCT_UNITS : SERVICE_UNITS} placeholder="Unit" title="Price is per" onChange={(unit) => set({ unit })} />
                  </View>
                </View>

                {editing.type === 'product' ? (
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Minimum order" optional />
                      <TextInput value={editing.moq} onChangeText={(t) => set({ moq: t.replace(/[^0-9.]/g, '') })} placeholder="e.g. 10" placeholderTextColor={B.faint} keyboardType="numeric" style={ui.input} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <FieldLabel label="Order unit" optional />
                      <TextInput value={editing.moqUnit} onChangeText={(moqUnit) => set({ moqUnit })} placeholder="e.g. pieces" placeholderTextColor={B.faint} style={ui.input} />
                    </View>
                  </View>
                ) : null}

                <FieldLabel label="Tag" optional />
                <TextInput value={editing.tag} onChangeText={(tag) => set({ tag })} placeholder={editing.type === 'product' ? 'e.g. In Stock' : 'e.g. Available Today'} placeholderTextColor={B.faint} maxLength={30} style={ui.input} />

                <FieldLabel label="Photo" optional />
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TouchableOpacity onPress={pickPhoto} activeOpacity={0.85} style={{ width: 84, height: 84, borderRadius: 12, borderWidth: 1, borderColor: B.border, borderStyle: editing.image ? 'solid' : 'dashed', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    {editing.image ? <Image source={{ uri: editing.image }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <LucideIcon name="Camera" size={22} color={B.primary} />}
                  </TouchableOpacity>
                  {editing.image ? (
                    <TouchableOpacity onPress={() => set({ image: null })} hitSlop={8} style={{ marginLeft: 12 }}>
                      <Text style={{ color: B.red, fontWeight: '700', fontSize: 12.5 }}>Remove</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </ScrollView>
            ) : null}
            <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
              <PrimaryButton label="Done" onPress={commit} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};
