import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';
import { Image } from 'expo-image';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { BackButton } from '../components/BackButton';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useResponsive } from '../lib/useResponsive';
import apiClient, { isNoReplyError, OTP_SEND_TIMEOUT_MS } from '../api/client';
import { OtpBoxInput } from '../components/OtpBoxInput';
import { OtpStatus, OtpStatusRow, PhoneNumberInput } from '../components/PhoneOtpControls';
import { GoogleIcon } from '../components/GoogleIcon';
import { signInWithGoogle } from '../lib/googleAuth';
import { googleLogin } from '../api/client';

// What a checked code gives /register: proof the number was verified, or,
// for a number that already has an account, its session.
type VerifiedOtp = { signupToken: string | null; exists: boolean; session: { token: string; user: any } | null };

export const RegisterScreen: React.FC<RootStackScreenProps<'Register'>> = ({ navigation }) => {
  const { width: screenWidth, layout, isTablet } = useResponsive();
  const insets = useSafeAreaInsets();

  const [fullName, setFullName] = useState('');
  // Email is optional — kept for receipts/notifications, not used for OTP.
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  // No password — the account is secured by the verified mobile number (OTP).

  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const lastSentPhoneRef = useRef<string>('');
  // From verify-otp: proof for /register that this number was verified.
  const [signupToken, setSignupToken] = useState<string | null>(null);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  // Resend allowed again after this many seconds (the server allows one code
  // every 30 s; a resend sends the same code while it is still valid).
  const [otpTimer, setOtpTimer] = useState(0);
  useEffect(() => {
    if (otpTimer <= 0) return;
    const id = setInterval(() => setOtpTimer((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [otpTimer > 0]);
  const [otpUserExists, setOtpUserExists] = useState(false);
  const [existingSession, setExistingSession] = useState<{ token: string; user: any } | null>(null);

  const { t } = useTranslation();
  const { register, hydrateSession } = useStore(
    useShallow((state) => ({ register: state.register, hydrateSession: state.hydrateSession }))
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Validate 10-digit Indian mobile number (starts with 6-9)
  const isValidPhone = (p: string) => /^[6-9]\d{9}$/.test(p.trim());
  // Email is optional; only validate format if entered
  const cleanEmail = email.trim().toLowerCase();
  const isValidEmail = cleanEmail === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);

  // Send OTP to phone number (SMS only)
  const handleSendOTP = async (targetPhone?: string) => {
    if (otpVerified || isSendingOtp || otpTimer > 0) return;
    const phone = (targetPhone || mobileNumber).trim();
    // The name first: the account is created by itself as soon as the code
    // comes in, so everything it needs must be there before the code is sent.
    if (!fullName.trim()) {
      setErrors((prev) => ({ ...prev, fullName: t('name_required') }));
      return;
    }
    if (!isValidPhone(phone)) {
      setErrors((prev) => ({ ...prev, mobileNumber: 'Enter a valid 10-digit mobile number (starts with 6–9)' }));
      return;
    }
    // Optionally warn about bad email format if they started filling it
    if (email && !isValidEmail) {
      setErrors((prev) => ({ ...prev, email: 'Enter a valid email address or leave it blank' }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.mobileNumber;
      return next;
    });
    setIsSendingOtp(true);
    try {
      // OTP is sent to phone via SMS only; email is optional extra info
      await apiClient.post(
        '/auth/send-otp',
        { phone, ...(cleanEmail ? { email: cleanEmail } : {}) },
        { timeout: OTP_SEND_TIMEOUT_MS }
      );
      setOtpSent(true);
      setOtpTimer(60);
      lastSentPhoneRef.current = phone;
      // No pop-up (as on Login): the code boxes appear, and the line under
      // them says where the code went.
    } catch (err: any) {
      if (isNoReplyError(err)) {
        // No answer in time: the text may well still arrive (the server
        // keeps going), so let them type it rather than calling it failed.
        setOtpSent(true);
        setOtpTimer(60);
        lastSentPhoneRef.current = phone;
        Alert.alert(
          'Code on its way',
          `Sending is taking longer than usual. If an SMS arrives on +91 ${phone}, enter the code below. If nothing arrives in a minute, tap Resend.`
        );
      } else {
        lastSentPhoneRef.current = '';
        Alert.alert('Could Not Send Code', err.response?.data?.message || 'Failed to send the verification code. Please try again.');
      }
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Checks a code with the server. Returns what /register needs, or null
  // (the reason is shown under the code boxes).
  const verifyingRef = useRef(false);
  const verifyCode = async (code: string): Promise<VerifiedOtp | null> => {
    if (!code || code.length < 6) {
      setErrors((prev) => ({ ...prev, otpCode: t('otp_required') }));
      return null;
    }
    if (verifyingRef.current) return null;
    verifyingRef.current = true;
    setIsVerifyingOtp(true);
    try {
      // Verify against the phone number (primary identifier)
      const verifyRes = await apiClient.post('/auth/verify-otp', {
        phone: mobileNumber.trim(),
        ...(cleanEmail ? { email: cleanEmail } : {}),
        otp: code,
      });
      const exists = !!verifyRes.data?.exists;
      const result: VerifiedOtp = {
        signupToken: verifyRes.data?.signupToken || null,
        exists,
        session: exists && verifyRes.data?.token ? { token: verifyRes.data.token, user: verifyRes.data.user } : null,
      };
      setOtpVerified(true);
      setSignupToken(result.signupToken);
      setOtpUserExists(exists);
      setExistingSession(result.session);
      setErrors((prev) => ({ ...prev, otpCode: '' }));
      return result;
    } catch (err: any) {
      setOtpVerified(false);
      setErrors((prev) => ({
        ...prev,
        otpCode:
          err.response?.data?.message ||
          (isNoReplyError(err) ? 'Could not check the code. Please check your connection and try again.' : 'Invalid OTP'),
      }));
      return null;
    } finally {
      verifyingRef.current = false;
      setIsVerifyingOtp(false);
    }
  };

  // Google Sign-In — fills name/email from Google profile if new user
  const handleGoogle = async () => {
    setGoogleLoading(true);
    try {
      const accessToken = await signInWithGoogle();
      const response = await googleLogin(accessToken);
      if (response.token && response.user) {
        await hydrateSession(response.token, response.user);
        navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'HomeTab' } }] });
        return;
      }
      if (response.name) setFullName(response.name);
      if (response.email) setEmail(response.email);
      Alert.alert('Almost there', 'We filled in your details from Google. Add your mobile number and verify it with the OTP to finish.');
    } catch (err: any) {
      if (err?.message !== 'Google Sign-In was cancelled') {
        Alert.alert('Google Sign-In Failed', err?.response?.data?.message || err?.message || 'Please try again.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const otpStatus: OtpStatus = otpVerified ? 'verified' : isVerifyingOtp ? 'verifying' : isSendingOtp ? 'sending' : otpSent ? 'sent' : 'idle';
  // As on Login: the code is only sent when "Send OTP" is tapped (it used to
  // go out as soon as 10 digits were typed), and the code boxes appear from
  // that tap on, so the SMS reader is already listening when the text arrives.
  const otpStarted = otpSent || isSendingOtp || otpVerified;

  // Creates the account by itself once all 6 digits are in, whether read
  // from the SMS, pasted or typed (as Login signs in). Each code is tried
  // once, so a wrong one doesn't loop.
  const triedCodeRef = useRef('');
  useEffect(() => {
    if (otpSent && otpCode.length === 6 && otpCode !== triedCodeRef.current && !isLoading && !isVerifyingOtp) {
      triedCodeRef.current = otpCode;
      handleRegister();
    }
  }, [otpCode, otpSent]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRegister = async () => {
    const newErrors: Record<string, string> = {};
    if (!fullName.trim()) newErrors.fullName = t('name_required');
    if (!isValidPhone(mobileNumber)) {
      newErrors.mobileNumber = mobileNumber ? 'Enter a valid 10-digit mobile number' : t('mobile_required');
    }
    if (email && !isValidEmail) newErrors.email = 'Enter a valid email address or leave it blank';
    if (!otpCode || otpCode.length < 6) newErrors.otpCode = t('otp_required');

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    if (isVerifyingOtp) return;

    // A typed code that hasn't been checked yet is checked here, instead of
    // asking them to press Verify first.
    const verified = otpVerified ? { signupToken, exists: otpUserExists, session: existingSession } : await verifyCode(otpCode);
    if (!verified) return;

    setIsLoading(true);
    try {
      if (!verified.exists) {
        await register({
          name: fullName.trim(),
          phone: mobileNumber.trim(),
          signupToken: verified.signupToken,
          ...(cleanEmail ? { email: cleanEmail } : {}),
        });
      } else if (verified.session) {
        await hydrateSession(verified.session.token, verified.session.user);
      } else {
        Alert.alert('Account Already Exists', 'Please log in with this mobile number instead.');
        navigation.replace('Login');
        return;
      }
      navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'HomeTab' } }] });
    } catch (error: any) {
      Alert.alert('Registration Failed', error.response?.data?.message || error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 40 + Math.max(insets.bottom, 20),
          alignSelf: isTablet ? 'center' : 'stretch',
          width: isTablet ? layout.maxContentWidth : '100%',
        }}
        enableOnAndroid
        keyboardShouldPersistTaps="handled"
        extraScrollHeight={20}
      >
        <View className="border-b border-slate-100/50 bg-primary-50/20 overflow-hidden flex items-center justify-center" style={{ width: isTablet ? layout.maxContentWidth : screenWidth, height: 220, borderBottomLeftRadius: 40, borderBottomRightRadius: 40 }}>
          <Image
            source={require('../../assets/2.jpeg')}
            style={{ width: isTablet ? layout.maxContentWidth : screenWidth, height: 210 }}
            contentFit="contain"
          />
        </View>
        <BackButton
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Onboarding'))}
          style={{ position: 'absolute', top: 12, left: 16 }}
        />

        <View className="px-6 mt-6 space-y-4">

          <View className="mb-2">
            <Text className="text-2xl font-extrabold text-slate-800">{t('create_account')}</Text>
            <Text className="text-slate-400 text-xs font-semibold mt-1">{t('join_needs2u')}</Text>
          </View>

          {/* Full Name */}
          <View>
            <Text className="text-slate-700 font-bold text-sm mb-1.5">{t('full_name')}</Text>
            <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-sm shadow-slate-100">
              <LucideIcon name="User" size={18} color="#083281" className="mr-3" />
              <TextInput
                placeholder={t('full_name')}
                placeholderTextColor="#94a3b8"
                className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-3.5"
                value={fullName}
                onChangeText={(val) => { setFullName(val); setErrors({ ...errors, fullName: '' }); }}
              />
            </View>
            {!!errors.fullName && (
              <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.fullName}</Text>
            )}
          </View>

          {/* Mobile Number — Primary OTP identifier */}
          <View>
            <View className="flex-row items-center justify-between mb-1.5">
              <Text className="text-slate-700 font-bold text-sm">{t('mobile_number')}</Text>
              <Text className="text-slate-400 text-xxs font-medium">
                {isValidPhone(mobileNumber) ? '' : 'Starts with 6–9'}
              </Text>
            </View>
            <PhoneNumberInput
              value={mobileNumber}
              status={otpStatus}
              canSend={false}
              showSendButton={false}
              onSend={() => handleSendOTP()}
              onChangeText={(cleaned) => {
                setMobileNumber(cleaned);
                setErrors((prev) => ({ ...prev, mobileNumber: '' }));
                // A different number needs its own code.
                if (cleaned !== lastSentPhoneRef.current) {
                  if (otpVerified || otpSent || otpCode) {
                    setOtpVerified(false);
                    setOtpSent(false);
                    setOtpCode('');
                    setOtpTimer(0);
                    triedCodeRef.current = '';
                  }
                }
              }}
            />
            {!!errors.mobileNumber && (
              <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.mobileNumber}</Text>
            )}
          </View>

          {/* Email — Optional, for receipts/notifications only */}
          <View>
            <View className="flex-row items-center justify-between mb-1.5">
              <Text className="text-slate-700 font-bold text-sm">{t('email_address')}</Text>
              <Text className="text-slate-400 text-xxs font-medium">Optional</Text>
            </View>
            <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-sm shadow-slate-100">
              <LucideIcon name="Mail" size={18} color="#083281" className="mr-3" />
              <TextInput
                placeholder="For order receipts & notifications"
                placeholderTextColor="#94a3b8"
                keyboardType="email-address"
                autoCapitalize="none"
                className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-3.5"
                value={email}
                onChangeText={(val) => {
                  setEmail(val);
                  setErrors({ ...errors, email: '' });
                }}
              />
            </View>
            {!!errors.email && (
              <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.email}</Text>
            )}
          </View>

          {/* OTP boxes: only after Send OTP. Filled from the SMS by itself
              (Android asks "Allow … to read this message?", iPhone offers
              the code above the keyboard), then checked by itself. */}
          {otpStarted ? (
          <View>
            <Text className="text-slate-700 font-bold text-sm mb-2">{t('otp_code')}</Text>
            <OtpBoxInput
              length={6}
              value={otpCode}
              autoFocus
              editable={!otpVerified}
              onChangeText={(val) => {
                setOtpCode(val);
                setErrors((prev) => ({ ...prev, otpCode: '' }));
                if (otpVerified) setOtpVerified(false);
              }}
            />
            {!!errors.otpCode && (
              <Text className="text-red-500 text-xxs font-bold mt-1.5 ml-1">{errors.otpCode}</Text>
            )}
            <OtpStatusRow phone={mobileNumber} status={otpStatus} secondsLeft={otpTimer} onResend={() => { setOtpCode(''); triedCodeRef.current = ''; handleSendOTP(); }} />
          </View>
          ) : null}

          {/* Send OTP first; once sent, the same button creates the account. */}
          <TouchableOpacity
            onPress={otpStarted ? handleRegister : () => handleSendOTP()}
            disabled={isLoading || isSendingOtp}
            className={`rounded-2xl py-4 items-center justify-center mt-6 shadow-md shadow-blue-900/10 active:scale-[0.98] ${isLoading || isSendingOtp ? 'bg-[#083281]/80' : 'bg-[#083281]'}`}
          >
            <Text className="text-white font-extrabold text-base">
              {isSendingOtp ? 'Sending OTP...' : !otpStarted ? 'Send OTP' : isLoading ? 'Creating...' : t('create_account')}
            </Text>
          </TouchableOpacity>

          <View className="flex-row items-center my-4">
            <View className="flex-grow h-px bg-slate-200/60" />
            <Text className="text-slate-400 text-[10px] font-extrabold mx-3 uppercase tracking-wider">Or</Text>
            <View className="flex-grow h-px bg-slate-200/60" />
          </View>

          <TouchableOpacity
            onPress={handleGoogle}
            disabled={isLoading || googleLoading}
            className="flex-row items-center justify-center border border-slate-200/80 rounded-2xl py-3 bg-white shadow-sm shadow-slate-100 active:scale-[0.98]"
          >
            <GoogleIcon size={18} />
            <Text className="text-slate-600 font-bold text-sm ml-2.5">
              {googleLoading ? 'Please wait…' : 'Sign in with Google'}
            </Text>
          </TouchableOpacity>

          <View className="flex-row items-center justify-center mt-4">
            <Text className="text-slate-400 text-xs font-semibold">{t('already_have_account')}</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text className="text-[#083281] font-bold text-xs"> {t('log_in')}</Text>
            </TouchableOpacity>
          </View>

        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
};

export default RegisterScreen;
