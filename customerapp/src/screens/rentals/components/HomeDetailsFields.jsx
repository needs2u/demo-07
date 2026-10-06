import React from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';

// Extra details collected for a home (House / Apartment / Villa) — not for
// PG/Hostel or commercial listings. Shared by the Post and Edit forms and by
// the search filters, so the three always ask the same questions.

// A home is every property type that is neither a PG/Hostel nor commercial.
export const isHomeType = (type) =>
  !!type && type !== 'PG/Hostel' && type !== 'Commercial Space' && type !== 'Coworking' && type !== 'Warehouse';

const inputClassName = 'bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100';
const labelClassName = 'text-sm font-bold text-text-primary mb-2';

// Yes / No, where neither being picked means "not specified". Tapping the
// selected answer again clears it.
export function YesNoField({ label, value, onChange }) {
  return (
    <View className="flex-row items-center justify-between mb-3">
      <Text className="text-sm font-semibold text-text-primary flex-1 mr-3">{label}</Text>
      <View className="flex-row">
        {[
          { text: 'Yes', answer: true },
          { text: 'No', answer: false },
        ].map(({ text, answer }) => {
          const isActive = value === answer;
          return (
            <TouchableOpacity
              key={text}
              onPress={() => onChange(isActive ? null : answer)}
              activeOpacity={0.8}
              className={`px-5 py-2 rounded-xl ml-2 ${isActive ? 'bg-primary' : 'bg-gray-50 border border-gray-100'}`}
            >
              <Text className={`text-sm font-bold ${isActive ? 'text-white' : 'text-text-secondary'}`}>{text}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export function LandmarkField({ value, onChange, label = 'Landmark', placeholder = 'e.g. Near City Hospital, opp. Metro Station' }) {
  return (
    <View className="mb-5">
      <Text className={labelClassName}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        className={inputClassName}
      />
    </View>
  );
}

export function FamilyMembersField({ value, onChange, label, placeholder }) {
  return (
    <View className="mb-5">
      <Text className={labelClassName}>{label}</Text>
      <TextInput
        value={value}
        // Whole numbers only.
        onChangeText={(text) => onChange(text.replace(/[^0-9]/g, ''))}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        keyboardType="number-pad"
        maxLength={2}
        className={inputClassName}
      />
    </View>
  );
}

// Kitchen / Dining Area / Balcony, then the number of family members.
// `values` holds hasKitchen, hasDiningArea, hasBalcony (true/false/null) and
// familyMembers (digits as a string); `onChange(key, value)` updates one.
export default function HomeDetailsFields({ values, onChange, title = 'Home Details', familyLabel, familyPlaceholder }) {
  return (
    <View>
      <View className="mb-2">
        <Text className={labelClassName}>{title}</Text>
        <YesNoField label="Kitchen" value={values.hasKitchen} onChange={(v) => onChange('hasKitchen', v)} />
        <YesNoField label="Dining Area" value={values.hasDiningArea} onChange={(v) => onChange('hasDiningArea', v)} />
        <YesNoField label="Balcony" value={values.hasBalcony} onChange={(v) => onChange('hasBalcony', v)} />
      </View>
      <FamilyMembersField
        value={values.familyMembers}
        onChange={(v) => onChange('familyMembers', v)}
        label={familyLabel}
        placeholder={familyPlaceholder}
      />
    </View>
  );
}

// The five fields as they are sent to the server: real values for a home,
// all cleared for every other property type.
export const homeDetailsPayload = (form) => {
  const isHome = isHomeType(form.type);
  const members = parseInt(form.familyMembers, 10);
  return {
    landmark: isHome ? (String(form.landmark || '').trim() || null) : null,
    hasKitchen: isHome ? (form.hasKitchen ?? null) : null,
    hasDiningArea: isHome ? (form.hasDiningArea ?? null) : null,
    hasBalcony: isHome ? (form.hasBalcony ?? null) : null,
    familyMembers: isHome && members > 0 ? members : null,
  };
};
