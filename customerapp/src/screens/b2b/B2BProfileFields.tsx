import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { LucideIcon } from '../../components/LucideIcon';
import { pickImages } from '../../lib/imagePicker';
import { resolveImageUrl, uploadImage } from '../../api/client';
import { b2bApi, B2BCategory, B2BOffers, OFFER_OPTIONS, SUPPLY_RANGES, SERVICE_MODES, PRODUCT_BUSINESS_TYPES, offersProducts, offersServices } from './b2bApi';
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
  // Products
  brandsText: string; // comma separated, as typed
  supplyRange: string;
  // Services
  serviceModes: string[];
  serviceAreas: string;
  experienceYears: string; // digits, as typed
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
  brandsText: (business?.brands || []).join(', '),
  supplyRange: business?.supplyRange || '',
  serviceModes: business?.serviceModes || [],
  serviceAreas: business?.serviceAreas || '',
  experienceYears: business?.experienceYears != null ? String(business.experienceYears) : '',
});

// What a listing being edited offers: as saved, else a guess from its
// business type (a service provider offers services), else not chosen yet.
export const offersFrom = (business: any): B2BOffers | null =>
  business?.offers || (business?.id ? (business.businessType === 'Service Provider' ? 'services' : business.businessType ? 'products' : null) : null);

const toList = (text: string) => text.split(',').map((t) => t.trim()).filter(Boolean);

// What to send to the API. Uploads the logo/cover first when they are still
// local files; throws if an upload fails so the form is not saved without
// the picture the owner chose.
// Details for what is not offered are cleared, so a business that stops
// selling products does not keep showing its brands.
export const profileExtraPayload = async (extra: B2BProfileExtra, offers: B2BOffers) => ({
  offers,
  businessType: offers === 'services' ? 'Service Provider' : extra.businessType,
  brands: offersProducts(offers) ? toList(extra.brandsText) : [],
  supplyRange: offersProducts(offers) && extra.supplyRange ? extra.supplyRange : null,
  serviceModes: offersServices(offers) ? extra.serviceModes : [],
  serviceAreas: offersServices(offers) ? extra.serviceAreas.trim() : null,
  experienceYears: offersServices(offers) && extra.experienceYears ? Number(extra.experienceYears) : null,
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

// "What do you offer?": three cards, asked first on the form.
export const OfferChooser: React.FC<{ value: B2BOffers | null; onChange: (value: B2BOffers) => void }> = ({ value, onChange }) => (
  <View style={{ flexDirection: 'row', gap: 8 }}>
    {OFFER_OPTIONS.map((option) => {
      const on = value === option.value;
      return (
        <TouchableOpacity
          key={option.value}
          activeOpacity={0.85}
          onPress={() => onChange(option.value)}
          accessibilityRole="radio"
          accessibilityState={{ selected: on }}
          style={{ flex: 1, borderRadius: 14, borderWidth: 1.5, borderColor: on ? B.primary : B.border, backgroundColor: on ? B.primarySoft : '#fff', paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' }}
        >
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: on ? B.primary : B.bg, alignItems: 'center', justifyContent: 'center' }}>
            <LucideIcon name={option.icon} size={20} color={on ? '#fff' : B.primary} />
          </View>
          <Text style={{ color: on ? B.primary : B.text, fontWeight: '800', fontSize: 13.5, marginTop: 6 }}>{option.label}</Text>
          <Text style={{ color: B.muted, fontSize: 10.5, textAlign: 'center', marginTop: 2 }} numberOfLines={2}>{option.hint}</Text>
          {on ? <View style={{ position: 'absolute', top: 6, right: 6 }}><LucideIcon name="CheckCircle2" size={16} color={B.primary} /></View> : null}
        </TouchableOpacity>
      );
    })}
  </View>
);

// A section heading inside the form, e.g. "About your products".
const SectionHeading: React.FC<{ icon: string; title: string; hint?: string }> = ({ icon, title, hint }) => (
  <View style={{ marginTop: 22, paddingTop: 14, borderTopWidth: 1, borderTopColor: B.border }}>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <LucideIcon name={icon} size={17} color={B.primary} />
      <Text style={{ color: B.text, fontWeight: '800', fontSize: 15, marginLeft: 8 }}>{title}</Text>
    </View>
    {hint ? <Text style={{ color: B.faint, fontSize: 11.5, marginTop: 3 }}>{hint}</Text> : null}
  </View>
);

// Several choices as chips, any number on.
const ChipsMulti: React.FC<{ options: string[]; value: string[]; onChange: (value: string[]) => void }> = ({ options, value, onChange }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
    {options.map((option) => {
      const on = value.includes(option);
      return (
        <TouchableOpacity
          key={option}
          activeOpacity={0.85}
          onPress={() => onChange(on ? value.filter((v) => v !== option) : [...value, option])}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: on }}
          style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 999, borderWidth: 1, borderColor: on ? B.primary : B.border, backgroundColor: on ? B.primarySoft : '#fff', paddingHorizontal: 12, paddingVertical: 8 }}
        >
          <LucideIcon name={on ? 'CheckSquare' : 'Square'} size={15} color={on ? B.primary : B.faint} />
          <Text style={{ color: on ? B.primary : B.text, fontWeight: '600', fontSize: 13, marginLeft: 6 }}>{option}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

export const B2BProfileFields: React.FC<{
  // The category currently chosen in the form; its sub-categories are offered.
  categoryName: string;
  // What the business offers; the product and service questions follow it.
  offers: B2BOffers | null;
  value: B2BProfileExtra;
  onChange: (value: B2BProfileExtra) => void;
}> = ({ categoryName, offers, value, onChange }) => {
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

      {/* A business offering only services is a service provider; the
          others say what kind of seller they are. */}
      {offers && offers !== 'services' ? (
        <>
          <FieldLabel label="What kind of seller are you?" optional />
          <B2BSelect
            value={value.businessType === 'Service Provider' ? '' : value.businessType}
            options={[NONE, ...PRODUCT_BUSINESS_TYPES]}
            placeholder="Manufacturer, supplier …"
            title="Business type"
            onChange={(type) => set({ businessType: type === NONE ? '' : type })}
          />
        </>
      ) : !offers ? (
        <>
          <FieldLabel label="Business type" optional />
          <B2BSelect value={value.businessType} options={[NONE, ...BUSINESS_TYPES]} placeholder="Select type" title="Business type" onChange={(type) => set({ businessType: type === NONE ? '' : type })} />
        </>
      ) : null}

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

      {offersProducts(offers) ? (
        <>
          <SectionHeading icon="Package" title="About your products" hint="Helps buyers looking for goods find you." />
          <FieldLabel label="Brands you make or deal in" optional />
          <TextInput value={value.brandsText} onChangeText={(brandsText) => set({ brandsText })} placeholder="e.g. Tata, Havells, own brand" placeholderTextColor={B.faint} style={ui.input} />
          <Text style={{ color: B.faint, fontSize: 11.5, marginTop: 4 }}>Separate with commas.</Text>
          <FieldLabel label="Where do you supply?" optional />
          <B2BSelect
            value={value.supplyRange}
            options={[NONE, ...SUPPLY_RANGES]}
            placeholder="Choose how far you deliver"
            title="You supply to"
            icon="Truck"
            onChange={(supplyRange) => set({ supplyRange: supplyRange === NONE ? '' : supplyRange })}
          />
          <Text style={{ color: B.faint, fontSize: 11.5, marginTop: 4 }}>Add your products with price and minimum order below.</Text>
        </>
      ) : null}

      {offersServices(offers) ? (
        <>
          <SectionHeading icon="Wrench" title="About your services" hint="Helps buyers looking for a service provider find you." />
          <FieldLabel label="Where do you provide the service?" optional />
          <ChipsMulti options={SERVICE_MODES} value={value.serviceModes} onChange={(serviceModes) => set({ serviceModes })} />
          <FieldLabel label="Areas you serve" optional />
          <TextInput value={value.serviceAreas} onChangeText={(serviceAreas) => set({ serviceAreas })} placeholder="e.g. Hyderabad, Secunderabad, Medchal" placeholderTextColor={B.faint} maxLength={500} style={ui.input} />
          <FieldLabel label="Years of experience" optional />
          <TextInput value={value.experienceYears} onChangeText={(t) => set({ experienceYears: t.replace(/[^0-9]/g, '').slice(0, 2) })} placeholder="e.g. 8" placeholderTextColor={B.faint} keyboardType="number-pad" maxLength={2} style={ui.input} />
          <Text style={{ color: B.faint, fontSize: 11.5, marginTop: 4 }}>Add your services with price below.</Text>
        </>
      ) : null}

      <SectionHeading icon="Store" title="Contact & hours" />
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
