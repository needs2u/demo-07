import React, { useRef } from 'react';
import { View, TextInput, NativeSyntheticEvent, TextInputKeyPressEventData } from 'react-native';

interface OtpBoxInputProps {
  length: number;
  value: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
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
    // to clear it, a second to actually move back), which read as "backspace
    // doesn't move automatically". Now clears whichever box has content
    // (current if filled, otherwise the previous one) and always moves
    // focus back a box in that same press, matching standard OTP-input UX.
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
    <View className="flex-row w-full justify-between">
      {digits.map((digit, idx) => (
        <TextInput
          key={idx}
          ref={(ref) => { inputRefs.current[idx] = ref; }}
          className={`text-center font-extrabold text-xl rounded-2xl border-2 ${
            digit ? 'border-[#083281] bg-blue-50/50' : 'border-slate-200 bg-white'
          } text-slate-800 shadow-sm shadow-slate-100`}
          style={{ width: 46, height: 56 }}
          keyboardType="number-pad"
          maxLength={1}
          value={digit}
          editable={editable}
          onChangeText={(val) => handleChange(val, idx)}
          onKeyPress={(e) => handleKeyPress(e, idx)}
          selectTextOnFocus
          blurOnSubmit={false}
        />
      ))}
    </View>
  );
};
