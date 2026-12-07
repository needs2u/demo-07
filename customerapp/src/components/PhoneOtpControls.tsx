import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Platform, ActivityIndicator } from 'react-native';
import { LucideIcon } from './LucideIcon';

// The two pieces of the phone + OTP sign-in used by Login and Register:
// the mobile number field with its one "Get OTP" button, and the line under
// the code boxes that says where the code went and offers Resend.

export type OtpStatus = 'idle' | 'sending' | 'sent' | 'verifying' | 'verified';

const NAVY = '#083281';
const GREEN = '#059669';
const MUTED = '#64748B';

// 9347840679 -> "93478 40679"
export const formatMobile = (phone: string) => (phone.length === 10 ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone);

const Chip: React.FC<{ label: string }> = ({ label }) => (
  <View
    style={{
      height: 34,
      paddingHorizontal: 10,
      borderRadius: 10,
      backgroundColor: '#ECFDF5',
      borderWidth: 1,
      borderColor: '#A7F3D0',
      flexDirection: 'row',
      alignItems: 'center',
    }}
  >
    <LucideIcon name="CheckCircle2" size={14} color={GREEN} />
    <Text style={{ marginLeft: 5, fontSize: 12.5, fontWeight: '800', color: '#047857' }}>{label}</Text>
  </View>
);

export const PhoneNumberInput: React.FC<{
  value: string;
  onChangeText: (value: string) => void;
  status: OtpStatus;
  canSend: boolean;
  onSend: () => void;
  editable?: boolean;
  // Off where the screen has its own Send OTP button (Login).
  showSendButton?: boolean;
}> = ({ value, onChangeText, status, canSend, onSend, editable = true, showSendButton = true }) => {
  const [focused, setFocused] = useState(false);
  const sending = status === 'sending';

  let action: React.ReactNode = null;
  // Verified is spelled out under the code boxes; a tick is enough here.
  if (status === 'verified') action = <LucideIcon name="CheckCircle2" size={22} color={GREEN} style={{ marginRight: 6 }} />;
  else if (status === 'sent' || status === 'verifying') action = <Chip label="Sent" />;
  else if (showSendButton && (sending || canSend)) {
    action = (
      <TouchableOpacity
        onPress={onSend}
        disabled={sending}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Get OTP"
        style={{
          height: 40,
          paddingHorizontal: 14,
          borderRadius: 12,
          backgroundColor: NAVY,
          opacity: sending ? 0.85 : 1,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        {sending ? <ActivityIndicator size="small" color="#ffffff" style={{ marginRight: 6 }} /> : null}
        <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '800' }}>{sending ? 'Sending' : 'Get OTP'}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View
      style={{
        height: 56,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 14,
        paddingRight: 8,
        borderRadius: 16,
        borderWidth: focused ? 1.5 : 1,
        borderColor: focused ? NAVY : '#E2E8F0',
        backgroundColor: '#ffffff',
      }}
    >
      <View style={{ flexShrink: 0 }}>
        <LucideIcon name="Phone" size={18} color={NAVY} />
      </View>
      <Text style={{ flexShrink: 0, marginLeft: 10, fontSize: 15, fontWeight: '700', color: '#0F172A' }}>+91</Text>
      <View style={{ flexShrink: 0, width: 1, height: 22, marginHorizontal: 10, backgroundColor: '#E2E8F0' }} />
      <TextInput
        value={value}
        onChangeText={(text) => onChangeText(text.replace(/[^0-9]/g, ''))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={editable}
        placeholder="10-digit mobile number"
        placeholderTextColor="#94A3B8"
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        maxLength={10}
        style={[
          // minWidth 0 lets the number give way to the button instead of
          // pushing the icon out (web inputs have a built-in minimum width).
          { flex: 1, minWidth: 0, fontSize: 15, fontWeight: '600', color: '#0F172A', letterSpacing: 0.5, paddingVertical: 0 },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
        ]}
      />
      {action ? <View style={{ flexShrink: 0, marginLeft: 8 }}>{action}</View> : null}
    </View>
  );
};

// Under the code boxes: where the code went, and Resend once allowed.
export const OtpStatusRow: React.FC<{
  phone: string;
  status: OtpStatus;
  secondsLeft: number;
  onResend: () => void;
}> = ({ phone, status, secondsLeft, onResend }) => {
  const number = `+91 ${formatMobile(phone)}`;

  let left: React.ReactNode;
  if (status === 'verified') {
    left = (
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <LucideIcon name="CheckCircle2" size={14} color={GREEN} />
        <Text style={{ marginLeft: 5, fontSize: 12.5, fontWeight: '700', color: '#047857' }}>Number verified</Text>
      </View>
    );
  } else if (status === 'verifying') {
    left = (
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <ActivityIndicator size="small" color={NAVY} style={{ marginRight: 6 }} />
        <Text style={{ fontSize: 12.5, fontWeight: '600', color: MUTED }}>Checking code…</Text>
      </View>
    );
  } else if (status === 'sending') {
    left = <Text style={{ fontSize: 12.5, fontWeight: '600', color: MUTED }}>Sending code to {number}…</Text>;
  } else if (status === 'sent') {
    left = (
      <Text style={{ fontSize: 12.5, color: MUTED }}>
        Sent to <Text style={{ fontWeight: '700', color: '#0F172A' }}>{number}</Text>
      </Text>
    );
  } else {
    left = <Text style={{ fontSize: 12.5, color: MUTED }}>We'll text a 6-digit code to your number</Text>;
  }

  const canResend = status === 'sent' || status === 'verifying';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, minHeight: 24 }}>
      <View style={{ flex: 1, marginRight: 10 }}>{left}</View>
      {canResend ? (
        secondsLeft > 0 ? (
          <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#94A3B8' }}>
            Resend in {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
          </Text>
        ) : (
          <TouchableOpacity onPress={onResend} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center' }}>
            <LucideIcon name="RefreshCw" size={13} color={NAVY} />
            <Text style={{ marginLeft: 5, fontSize: 12.5, fontWeight: '800', color: NAVY }}>Resend OTP</Text>
          </TouchableOpacity>
        )
      ) : null}
    </View>
  );
};
