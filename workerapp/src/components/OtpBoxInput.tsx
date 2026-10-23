import React, { useEffect, useRef } from 'react';
import { View, TextInput, StyleSheet, NativeSyntheticEvent, TextInputKeyPressEventData } from 'react-native';
import { COLORS } from '../theme/colors';
import { listenForSmsCode } from '../../modules/sms-consent';

interface OtpBoxInputProps {
  length: number;
  value: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
  // Offer the code from an incoming SMS (iOS keyboard suggestion, Android
  // autofill). Off for codes that don't arrive by SMS, e.g. job-start OTPs.
  smsAutofill?: boolean;
  autoFocus?: boolean;
}

/**
 * Pure UI replacement for a plain OTP TextInput: renders one box per digit
 * with auto-advance/backspace-to-previous focus, but stays a controlled
 * component driven entirely by `value`/`onChangeText` so callers keep their
 * existing state, validation, and submit logic unchanged.
 */
export const OtpBoxInput: React.FC<OtpBoxInputProps> = ({
  length,
  value,
  onChangeText,
  editable = true,
  smsAutofill = true,
  autoFocus = false,
}) => {
  const inputRefs = useRef<Array<TextInput | null>>([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');

  // Android: fill the boxes from the OTP SMS once the user taps Allow.
  const onChangeTextRef = useRef(onChangeText);
  onChangeTextRef.current = onChangeText;
  useEffect(() => {
    if (!smsAutofill || !editable) return;
    return listenForSmsCode(length, (code) => onChangeTextRef.current(code));
  }, [smsAutofill, editable, length]);

  const handleChange = (val: string, index: number) => {
    let cleaned = val.replace(/\D/g, '');
    // Typing into a box that already holds a digit gives both; keep the new one.
    if (cleaned.length === 2 && digits[index]) {
      cleaned = cleaned[0] === digits[index] ? cleaned[1] : cleaned[0];
    }
    if (cleaned.length > 1) {
      // A pasted or SMS-autofilled code: spread it over the boxes, from the
      // first box when it is the whole code, otherwise from this one.
      const start = cleaned.length >= length ? 0 : index;
      const next = digits.slice();
      cleaned.slice(0, length - start).split('').forEach((d, i) => { next[start + i] = d; });
      onChangeText(next.join('').slice(0, length));
      inputRefs.current[Math.min(start + cleaned.length, length) - 1]?.focus();
      return;
    }
    const chars = value.split('');
    chars[index] = cleaned;
    const newValue = chars.join('').slice(0, length);
    onChangeText(newValue);

    if (cleaned && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: NativeSyntheticEvent<TextInputKeyPressEventData>, index: number) => {
    if (e.nativeEvent.key !== 'Backspace') return;
    // Was: only moved focus back when the current box was ALREADY empty —
    // meaning a box with a digit needed two separate backspace presses (one
    // to clear it, a second to actually move back). Now clears whichever
    // box has content and always moves focus back in that same press.
    const chars = value.split('');
    if (digits[index]) {
      chars[index] = '';
    } else if (index > 0) {
      chars[index - 1] = '';
    }
    onChangeText(chars.join(''));
    if (index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <View style={styles.otpRow}>
      {digits.map((digit, idx) => (
        <TextInput
          key={idx}
          ref={(ref) => { inputRefs.current[idx] = ref; }}
          style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
          keyboardType="number-pad"
          // Room for a whole pasted/autofilled code; handleChange spreads it.
          maxLength={length}
          textContentType={smsAutofill ? 'oneTimeCode' : 'none'}
          autoComplete={smsAutofill ? 'sms-otp' : 'off'}
          value={digit}
          editable={editable}
          onChangeText={(val) => handleChange(val, idx)}
          onKeyPress={(e) => handleKeyPress(e, idx)}
          placeholder="-"
          placeholderTextColor={COLORS.textMuted}
          blurOnSubmit={false}
          selectTextOnFocus
          autoFocus={autoFocus && idx === 0}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  otpBox: {
    width: 42,
    height: 52,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  otpBoxFilled: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surface,
  },
});
