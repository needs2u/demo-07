import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../components/LucideIcon';
import { B, PrimaryButton, Tx, ui } from './b2b/b2bUi';

// The form an owner sends to admin for a plan that is assigned by hand: B2B
// packages and rental plans for many flats. Nothing is paid here; admin calls
// them, takes the payment outside the app and assigns the plan.

export type PlanRequestValues = { name: string; phone: string; email: string; message: string };

export const REQUEST_STATUS: Record<string, { label: string; color: string; bg: string }> = {
  New: { label: 'Sent', color: B.primary, bg: B.primarySoft },
  Contacted: { label: 'In progress', color: '#B45309', bg: B.amberSoft },
  Assigned: { label: 'Plan started', color: B.green, bg: B.greenSoft },
  Declined: { label: 'Not taken forward', color: B.red, bg: B.redSoft },
};

export const isOpenRequest = (request: { status: string }) => request.status === 'New' || request.status === 'Contacted';

export const FieldLabel: React.FC<{ label: string; optional?: boolean }> = ({ label, optional }) => (
  <Tx style={{ color: B.text, fontSize: 13, fontWeight: '600', marginTop: 12, marginBottom: 6 }}>{optional ? `${label} (optional)` : label}</Tx>
);

export const PlanRequestSheet: React.FC<{
  visible: boolean;
  title: string;
  note: string;
  values: PlanRequestValues;
  onChange: (values: Partial<PlanRequestValues>) => void;
  onClose: () => void;
  onSend: () => void;
  sending: boolean;
  messagePlaceholder: string;
  children?: React.ReactNode;
}> = ({ visible, title, note, values, onChange, onClose, onSend, sending, messagePlaceholder, children }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '90%' }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ flex: 1, color: B.text, fontWeight: '800', fontSize: 16 }}>{title}</Text>
              <TouchableOpacity onPress={onClose} hitSlop={10}><LucideIcon name="X" size={20} color={B.muted} /></TouchableOpacity>
            </View>
            <Tx style={{ color: B.muted, fontSize: 13, marginTop: 4, lineHeight: 18 }}>{note}</Tx>

            {children}

            <FieldLabel label="Your name" />
            <TextInput
              value={values.name}
              onChangeText={(name) => onChange({ name })}
              placeholder="Your name"
              placeholderTextColor={B.faint}
              maxLength={80}
              style={ui.input}
            />
            <FieldLabel label="Phone number" />
            <TextInput
              value={values.phone}
              onChangeText={(phone) => onChange({ phone: phone.replace(/[^0-9+ -]/g, '') })}
              placeholder="The number to call you on"
              placeholderTextColor={B.faint}
              keyboardType="phone-pad"
              maxLength={20}
              style={ui.input}
            />
            <FieldLabel label="Email" optional />
            <TextInput
              value={values.email}
              onChangeText={(email) => onChange({ email })}
              placeholder="you@company.com"
              placeholderTextColor={B.faint}
              keyboardType="email-address"
              autoCapitalize="none"
              maxLength={120}
              style={ui.input}
            />
            <FieldLabel label="Anything you want to tell us" optional />
            <TextInput
              value={values.message}
              onChangeText={(message) => onChange({ message })}
              placeholder={messagePlaceholder}
              placeholderTextColor={B.faint}
              multiline
              maxLength={1000}
              style={[ui.input, { height: 84, paddingTop: 10, textAlignVertical: 'top' }]}
            />
            <PrimaryButton label="Send request" onPress={onSend} loading={sending} style={{ marginTop: 16 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
