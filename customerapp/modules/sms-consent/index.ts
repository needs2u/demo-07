import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

// Reads the OTP from the next SMS (Android only, native code in ./android).
// Android shows "Allow … to read this message?"; on Allow the code is passed
// to onCode. Missing on iOS, web and in Expo Go, where this does nothing —
// iOS offers the code above the keyboard instead (textContentType
// "oneTimeCode" in OtpBoxInput).
type SmsConsentNative = {
  start(): void;
  stop(): void;
  addListener(event: 'onSms', listener: (event: { message: string }) => void): { remove(): void };
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<SmsConsentNative>('SmsConsent') : null;

// The first run of exactly `length` digits in the message, e.g. "555587" in
// "555587 is your Needs2U login OTP…". The backslashes are doubled: in a
// template string "\d" is just "d", and the pattern then looked for the
// letter d, so no code was ever found and the boxes stayed empty after Allow.
const extractCode = (message: string, length: number): string | null =>
  message.match(new RegExp(`(?:^|\\D)(\\d{${length}})(?:\\D|$)`))?.[1] ?? null;

// Starts listening and returns a function that stops it. Keeps listening
// after each code, so a resent OTP is picked up too.
export const listenForSmsCode = (length: number, onCode: (code: string) => void): (() => void) => {
  if (!native) return () => {};
  const subscription = native.addListener('onSms', ({ message }) => {
    const code = extractCode(message, length);
    if (code) onCode(code);
    native.start();
  });
  native.start();
  return () => {
    subscription.remove();
    native.stop();
  };
};
