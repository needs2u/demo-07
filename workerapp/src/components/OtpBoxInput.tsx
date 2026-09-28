import React, { useRef } from 'react';
import { View, TextInput, StyleSheet, NativeSyntheticEvent, TextInputKeyPressEventData } from 'react-native';
import { COLORS } from '../theme/colors';

interface OtpBoxInputProps {
  length: number;
  value: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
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
  autoFocus = false,
}) => {
  const inputRefs = useRef<Array<TextInput | null>>([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');

  const handleChange = (val: string, index: number) => {
    const cleaned = val.replace(/\D/g, '');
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
          maxLength={1}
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
