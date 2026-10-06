import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { B, ui } from './b2bUi';

// A dropdown: a field that opens a bottom sheet of options.
export const B2BSelect: React.FC<{
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  title?: string;
  icon?: string;
  style?: StyleProp<ViewStyle>;
}> = ({ value, options, onChange, placeholder = 'Select', title, icon, style }) => {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  return (
    <>
      <TouchableOpacity activeOpacity={0.85} onPress={() => setOpen(true)} style={[ui.input, { flexDirection: 'row', alignItems: 'center' }, style]}>
        {icon ? <LucideIcon name={icon} size={15} color={B.muted} style={{ marginRight: 8 }} /> : null}
        <Text style={{ flex: 1, color: value ? B.text : B.faint, fontSize: 14 }} numberOfLines={1}>{value || placeholder}</Text>
        <LucideIcon name="ChevronDown" size={16} color={B.muted} />
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity activeOpacity={1} onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
          <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '70%', paddingTop: 16, paddingBottom: insets.bottom + 8 }}>
            {title ? <Text style={{ color: B.text, fontWeight: '800', fontSize: 16, paddingHorizontal: 16, marginBottom: 6 }}>{title}</Text> : null}
            <ScrollView keyboardShouldPersistTaps="handled">
              {options.map((option) => (
                <TouchableOpacity
                  key={option}
                  onPress={() => { onChange(option); setOpen(false); }}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13 }}
                >
                  <Text style={{ flex: 1, color: B.text, fontSize: 14.5, fontWeight: option === value ? '700' : '500' }}>{option}</Text>
                  {option === value ? <LucideIcon name="Check" size={18} color={B.primary} /> : null}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

export const FieldLabel: React.FC<{ label: string; required?: boolean; optional?: boolean }> = ({ label, required, optional }) => (
  <View style={{ flexDirection: 'row', marginBottom: 6, marginTop: 14 }}>
    <Text style={{ color: B.muted, fontSize: 12.5, fontWeight: '600' }}>{label}</Text>
    {required ? <Text style={{ color: B.red, fontSize: 12.5, fontWeight: '700' }}> *</Text> : null}
    {optional ? <Text style={{ color: B.faint, fontSize: 12.5 }}> (Optional)</Text> : null}
  </View>
);
