import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, StyleSheet, Animated, Platform } from 'react-native';
import { COLORS } from '../theme/colors';
import { listenForSmsCode } from '../../modules/sms-consent';

interface OtpBoxInputProps {
  length: number;
  value: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
  // Offer the code from an incoming SMS (iOS keyboard suggestion, Android
  // autofill and the "Allow … to read this message?" prompt). Off for codes
  // that don't arrive by SMS, e.g. job-start OTPs.
  smsAutofill?: boolean;
  autoFocus?: boolean;
}

// The code in what was typed, pasted or autofilled: a run of exactly
// `length` digits ("Your OTP is 123456" gives 123456), otherwise the digits
// in it, cut to `length`.
export const otpFromText = (text: string, length: number): string => {
  const runs = text.split(/\D+/).filter(Boolean);
  return (runs.find((run) => run.length === length) || runs.join('')).slice(0, length);
};

/**
 * One box per digit, backed by a single invisible text field laid over the
 * boxes. It used to be one field per box: the keyboard's "code from
 * Messages" suggestion and Android autofill then only reached the focused
 * box, so the code often didn't go in. One field takes the whole code at
 * once, pastes work, and backspace behaves normally. Still a controlled
 * component driven by `value` / `onChangeText`.
 */
export const OtpBoxInput: React.FC<OtpBoxInputProps> = ({
  length,
  value,
  onChangeText,
  editable = true,
  smsAutofill = true,
  autoFocus = false,
}) => {
  const [focused, setFocused] = useState(false);
  const digits = Array.from({ length }, (_, i) => value[i] || '');
  // The box the next digit goes into (the last one once all are filled).
  const activeIndex = Math.min(value.length, length - 1);

  // Android: fill the boxes from the OTP SMS once the user taps Allow.
  const onChangeTextRef = useRef(onChangeText);
  onChangeTextRef.current = onChangeText;
  useEffect(() => {
    if (!smsAutofill || !editable) return;
    return listenForSmsCode(length, (code) => onChangeTextRef.current(code));
  }, [smsAutofill, editable, length]);

  // A blinking caret in the active box while the field has focus.
  const blink = useRef(new Animated.Value(1)).current;
  const showCaret = focused && editable && value.length < length;
  useEffect(() => {
    if (!showCaret) return;
    blink.setValue(1);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 0, duration: 450, delay: 350, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(blink, { toValue: 1, duration: 450, useNativeDriver: Platform.OS !== 'web' }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [showCaret, activeIndex, blink]);

  return (
    <View style={styles.wrap}>
      <View style={styles.otpRow} pointerEvents="none">
        {digits.map((digit, idx) => {
          const isActive = focused && editable && idx === activeIndex;
          return (
            <View key={idx} style={[styles.otpBox, digit ? styles.otpBoxFilled : null, isActive ? styles.otpBoxActive : null]}>
              {digit ? (
                <Text style={styles.digit}>{digit}</Text>
              ) : isActive && showCaret ? (
                <Animated.View style={[styles.caret, { opacity: blink }]} />
              ) : (
                <Text style={styles.placeholder}>-</Text>
              )}
            </View>
          );
        })}
      </View>

      {/* The real field: invisible, over the boxes, so a tap on any box
          focuses it and a long press offers Paste. Hidden with near-zero
          opacity and a 1px font: a transparent text colour alone isn't
          honoured on every Android phone, and the typed code then showed
          on top of the first box. (Not opacity 0, which can stop autofill;
          16px on web, where a smaller font makes mobile browsers zoom.) */}
      <TextInput
        value={value}
        onChangeText={(text) => onChangeText(otpFromText(text, length))}
        keyboardType="number-pad"
        textContentType={smsAutofill ? 'oneTimeCode' : 'none'}
        autoComplete={smsAutofill ? 'sms-otp' : 'off'}
        importantForAutofill={smsAutofill ? 'yes' : 'no'}
        editable={editable}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        caretHidden
        selectionColor="transparent"
        underlineColorAndroid="transparent"
        accessibilityLabel={`${length}-digit code`}
        style={[styles.hiddenInput, Platform.OS === 'web' ? ({ outlineStyle: 'none', caretColor: 'transparent' } as any) : null]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surface,
  },
  otpBoxActive: {
    borderColor: COLORS.primary,
    borderWidth: 2,
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  digit: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  placeholder: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  caret: {
    width: 2,
    height: 22,
    borderRadius: 1,
    backgroundColor: COLORS.primary,
  },
  hiddenInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: Platform.OS === 'web' ? 16 : 1,
    opacity: 0.011,
  },
});
