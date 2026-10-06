import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { LucideIcon } from '../../components/LucideIcon';
import { pickImages } from '../../lib/imagePicker';
import { resolveImageUrl, uploadImage } from '../../api/client';
import { b2bApi, B2BCategory } from './b2bApi';
import { B, clock, ui } from './b2bUi';
import { B2BSelect, FieldLabel } from './B2BSelect';
import { BUSINESS_TYPES } from './B2BBusinessListScreen';

// The marketplace profile details of a listing, edited as one block inside
// the add/edit business form.
export interface B2BProfileExtra {
  businessType: string;
  subCategory: string;
  whatsapp: string;
  openingTime: string; // "HH:mm" or ''
  closingTime: string;
  tagsText: string; // comma separated, as typed
  highlightsText: string;
  logo: string | null; // remote URL, or a local file not uploaded yet
  coverImage: string | null;
}

export const profileExtraFrom = (business: any): B2BProfileExtra => ({
  businessType: business?.businessType || '',
  subCategory: business?.subCategory || '',
  whatsapp: business?.whatsapp || '',
  openingTime: business?.openingTime || '',
  closingTime: business?.closingTime || '',
  tagsText: (business?.tags || []).join(', '),
  highlightsText: (business?.highlights || []).join(', '),
  logo: business?.logo || null,
  coverImage: business?.coverImage || null,
});

const toList = (text: string) => text.split(',').map((t) => t.trim()).filter(Boolean);

// What to send to the API. Uploads the logo/cover first when they are still
// local files; throws if an upload fails so the form is not saved without
// the picture the owner chose.
export const profileExtraPayload = async (extra: B2BProfileExtra) => ({
  businessType: extra.businessType,
  subCategory: extra.subCategory,
  whatsapp: extra.whatsapp.trim(),
  openingTime: extra.openingTime,
  closingTime: extra.closingTime,
  tags: toList(extra.tagsText),
  highlights: toList(extra.highlightsText),
  logo: extra.logo ? await uploadImage(extra.logo) : null,
  coverImage: extra.coverImage ? await uploadImage(extra.coverImage) : null,
});

// Every half hour of the day, shown as "9:00 AM" and stored as "09:00".
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const TIME_LABELS = TIMES.map(clock);
const NOT_SET = 'Not set';

const TimeSelect: React.FC<{ value: string; onChange: (value: string) => void; title: string }> = ({ value, onChange, title }) => (
  <B2BSelect
    value={value ? clock(value) : ''}
    options={[NOT_SET, ...TIME_LABELS]}
    placeholder={NOT_SET}
    title={title}
    icon="Clock"
    onChange={(label) => onChange(label === NOT_SET ? '' : TIMES[TIME_LABELS.indexOf(label)])}
  />
);

const PictureField: React.FC<{ label: string; value: string | null; wide?: boolean; onChange: (uri: string | null) => void }> = ({ label, value, wide, onChange }) => {
  const pick = async () => {
    const uris = await pickImages({ multiple: false, quality: 0.8 });
    if (uris.length > 0) onChange(uris[0]);
  };
  const uri = value ? (value.startsWith('http') ? resolveImageUrl(value) : value) : null;
  return (
    <View style={{ flex: 1 }}>
      <FieldLabel label={label} optional />
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={pick}
        style={{ height: 96, borderRadius: 12, borderWidth: 1, borderColor: B.border, borderStyle: uri ? 'solid' : 'dashed', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
      >
        {uri ? (
          <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit={wide ? 'cover' : 'contain'} />
        ) : (
          <>
            <LucideIcon name="Camera" size={20} color={B.primary} />
            <Text style={{ color: B.primary, fontWeight: '700', fontSize: 12, marginTop: 4 }}>Add {label.toLowerCase()}</Text>
          </>
        )}
      </TouchableOpacity>
      {uri ? (
        <TouchableOpacity onPress={() => onChange(null)} hitSlop={8} style={{ marginTop: 6 }}>
          <Text style={{ color: B.red, fontWeight: '700', fontSize: 12 }}>Remove</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export const B2BProfileFields: React.FC<{
  // The category currently chosen in the form; its sub-categories are offered.
  categoryName: string;
  value: B2BProfileExtra;
  onChange: (value: B2BProfileExtra) => void;
}> = ({ categoryName, value, onChange }) => {
  const [categories, setCategories] = useState<B2BCategory[]>([]);
  useEffect(() => {
    b2bApi.categories().then(setCategories).catch(() => undefined);
  }, []);

  const set = (patch: Partial<B2BProfileExtra>) => onChange({ ...value, ...patch });
  const subCategories = categories.find((c) => c.name === categoryName)?.subCategories.map((s) => s.name) || [];
  const NONE = 'None';

  return (
    <View style={{ marginTop: 6 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <PictureField label="Logo" value={value.logo} onChange={(logo) => set({ logo })} />
        <PictureField label="Cover photo" wide value={value.coverImage} onChange={(coverImage) => set({ coverImage })} />
      </View>

      <FieldLabel label="Business type" optional />
      <B2BSelect value={value.businessType} options={[NONE, ...BUSINESS_TYPES]} placeholder="Select type" title="Business type" onChange={(type) => set({ businessType: type === NONE ? '' : type })} />

      {subCategories.length > 0 || value.subCategory ? (
        <>
          <FieldLabel label="Sub-category" optional />
          <B2BSelect
            value={value.subCategory}
            // A sub-category saved earlier stays selectable even if the
            // category was changed since.
            options={[NONE, ...Array.from(new Set([...subCategories, ...(value.subCategory ? [value.subCategory] : [])]))]}
            placeholder="Select sub-category"
            title={`${categoryName || 'Category'} sub-categories`}
            onChange={(name) => set({ subCategory: name === NONE ? '' : name })}
          />
        </>
      ) : null}

      <FieldLabel label="WhatsApp number" optional />
      <TextInput
        value={value.whatsapp}
        onChangeText={(text) => set({ whatsapp: text.replace(/[^0-9+]/g, '') })}
        placeholder="e.g. 9876543210"
        placeholderTextColor={B.faint}
        keyboardType="phone-pad"
        maxLength={15}
        style={ui.input}
      />

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <FieldLabel label="Opens at" optional />
          <TimeSelect value={value.openingTime} title="Opens at" onChange={(openingTime) => set({ openingTime })} />
        </View>
        <View style={{ flex: 1 }}>
          <FieldLabel label="Closes at" optional />
          <TimeSelect value={value.closingTime} title="Closes at" onChange={(closingTime) => set({ closingTime })} />
        </View>
      </View>

      <FieldLabel label="Tags" optional />
      <TextInput value={value.tagsText} onChangeText={(tagsText) => set({ tagsText })} placeholder="Wholesale, Bulk Orders, Custom Solutions" placeholderTextColor={B.faint} style={ui.input} />
      <Text style={{ color: B.faint, fontSize: 11.5, marginTop: 4 }}>Separate with commas. Shown as chips on your listing.</Text>

      <FieldLabel label="Key highlights" optional />
      <TextInput value={value.highlightsText} onChangeText={(highlightsText) => set({ highlightsText })} placeholder="On-Time Delivery, Quality Assurance, 24/7 Support" placeholderTextColor={B.faint} style={ui.input} />
      <Text style={{ color: B.faint, fontSize: 11.5, marginTop: 4 }}>Separate with commas. Shown on your profile.</Text>
    </View>
  );
};
