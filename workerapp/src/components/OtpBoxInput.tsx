import React, { useEffect, useRef } from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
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
  const inputRefs = useRef<Array<any>>([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');

  // Android: fill the boxes from the OTP SMS once the user taps Allow.
  const onChangeTextRef = useRef(onChangeText);
  onChangeTextRef.current = onChangeText;
  useEffect(() => {
    if (!smsAutofill || !editable) return;
    return listenForSmsCode(length, (code) => onChangeTextRef.current(code));
  }, [smsAutofill, editable, length]);

  // What a change added to box `index`: a box that already holds a digit
  // gets the new text beside it (the cursor may be on either side).
  const addedText = (val: string, index: number) => {
    const old = digits[index];
    if (!old || val.length < 2) return val;
    if (val.startsWith(old)) return val.slice(old.length);
    if (val.endsWith(old)) return val.slice(0, -old.length);
    return val;
  };

  // The code in what was pasted: a run of exactly `length` digits ("Your
  // OTP is 123456" gives 123456), otherwise every digit in it.
  const codeIn = (text: string) => {
    const runs = text.split(/\D+/).filter(Boolean);
    return runs.find((run) => run.length === length) || runs.join('');
  };

  const handleChange = (val: string, index: number) => {
    // The whole text first: the box's own digit may have been selected and
    // replaced by the paste.
    const whole = codeIn(val);
    const cleaned = whole.length === length ? whole : codeIn(addedText(val, index));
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

  const handleKeyPress = (e: any, index: number) => {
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
          // No maxLength: it cut a paste short before handleChange saw it
          // ("OTP: 123456" arrived as "OTP: 1"). handleChange reads the code
          // out of whatever comes and spreads it over the boxes.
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
