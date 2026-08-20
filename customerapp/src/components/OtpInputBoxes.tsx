import React, { useRef, useEffect } from 'react';
import { View, TextInput, StyleSheet, Platform, NativeSyntheticEvent, TextInputKeyPressEventData } from 'react-native';

interface OtpInputBoxesProps {
  value: string;
  onChange: (otp: string) => void;
  length?: number;
  hasError?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}

export const OtpInputBoxes: React.FC<OtpInputBoxesProps> = ({
  value = '',
  onChange,
  length = 6,
  hasError = false,
  disabled = false,
  autoFocus = false,
}) => {
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const otpArray = Array.from({ length }, (_, i) => value[i] || '');

  useEffect(() => {
    if (autoFocus && inputRefs.current[0]) {
      inputRefs.current[0]?.focus();
    }
  }, [autoFocus]);

  const handleChangeText = (text: string, index: number) => {
    if (disabled) return;

    // Handle full paste (e.g. "123456" or "123-456")
    const cleaned = text.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const pasteDigits = cleaned.slice(0, length);
      onChange(pasteDigits);
      const nextFocusIndex = Math.min(pasteDigits.length, length - 1);
      inputRefs.current[nextFocusIndex]?.focus();
      return;
    }

    // Handle single digit input
    const singleDigit = cleaned.slice(-1);
    const newOtpArray = [...otpArray];
    newOtpArray[index] = singleDigit;
    const newOtpString = newOtpArray.join('');
    onChange(newOtpString);

    if (singleDigit && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
    index: number
  ) => {
    if (disabled) return;

    if (e.nativeEvent.key === 'Backspace') {
      if (!otpArray[index] && index > 0) {
        // Move back to previous box and clear it
        const newOtpArray = [...otpArray];
        newOtpArray[index - 1] = '';
        onChange(newOtpArray.join(''));
        inputRefs.current[index - 1]?.focus();
      } else if (otpArray[index]) {
        // Clear current box
        const newOtpArray = [...otpArray];
        newOtpArray[index] = '';
        onChange(newOtpArray.join(''));
      }
    }
  };

  return (
    <View style={styles.container}>
      {Array.from({ length }).map((_, index) => {
        const isFilled = !!otpArray[index];
        return (
          <TextInput
            key={index}
            ref={(ref) => {
              inputRefs.current[index] = ref;
            }}
            value={otpArray[index]}
            onChangeText={(text) => handleChangeText(text, index)}
            onKeyPress={(e) => handleKeyPress(e, index)}
            keyboardType="number-pad"
            maxLength={length} // allow paste handling
            selectTextOnFocus
            editable={!disabled}
            style={[
              styles.inputBox,
              isFilled && styles.inputBoxFilled,
              hasError && styles.inputBoxError,
              disabled && styles.inputBoxDisabled,
            ]}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            textAlign="center"
          />
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 270,
    gap: 6,
  },
  inputBox: {
    flex: 1,
    height: 40,
    maxWidth: 40,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
    color: '#083281',
    textAlign: 'center',
    ...Platform.select({
      web: {
        outlineStyle: 'none',
        transition: 'all 0.15s ease',
      } as any,
      default: {},
    }),
  },
  inputBoxFilled: {
    borderColor: '#083281',
    backgroundColor: '#ffffff',
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  inputBoxError: {
    borderColor: '#ef4444',
    backgroundColor: '#fef2f2',
  },
  inputBoxDisabled: {
    opacity: 0.6,
    backgroundColor: '#f1f5f9',
  },
});
