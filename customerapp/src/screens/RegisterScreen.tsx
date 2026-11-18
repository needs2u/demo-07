import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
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
import apiClient from '../api/client';
import { OtpBoxInput } from '../components/OtpBoxInput';
import { GoogleIcon } from '../components/GoogleIcon';
import { signInWithGoogle } from '../lib/googleAuth';
import { googleLogin } from '../api/client';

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
    if (otpVerified || isSendingOtp) return;
    const phone = (targetPhone || mobileNumber).trim();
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
      await apiClient.post('/auth/send-otp', {
        phone,
        ...(cleanEmail ? { email: cleanEmail } : {}),
      });
      setOtpSent(true);
      lastSentPhoneRef.current = phone;
      Alert.alert(t('verification_sent'), `OTP sent to +91 ${phone} via SMS.`);
    } catch (err: any) {
      lastSentPhoneRef.current = '';
      Alert.alert(
        'Could Not Send Code',
        err.response?.data?.message || 'Failed to send the verification code. Please check your connection and try again.'
      );
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Auto-send OTP when valid 10-digit mobile number is entered
  useEffect(() => {
    const clean = mobileNumber.trim();
    if (
      isValidPhone(clean) &&
      clean !== lastSentPhoneRef.current &&
      !otpSent &&
      !otpVerified &&
      !isSendingOtp &&
      !isLoading
    ) {
      handleSendOTP(clean);
    }
  }, [mobileNumber]);

  const handleVerifyOTP = async () => {
    if (!otpCode || otpCode.length < 6) {
      setErrors({ ...errors, otpCode: t('otp_required') });
      return;
    }
    setIsVerifyingOtp(true);
    try {
      // Verify against the phone number (primary identifier)
      const verifyRes = await apiClient.post('/auth/verify-otp', {
        phone: mobileNumber,
        ...(cleanEmail ? { email: cleanEmail } : {}),
        otp: otpCode,
      });
      setOtpVerified(true);
      setSignupToken(verifyRes.data?.signupToken || null);
      const exists = !!verifyRes.data?.exists;
      setOtpUserExists(exists);
      setExistingSession(exists && verifyRes.data?.token ? { token: verifyRes.data.token, user: verifyRes.data.user } : null);
      setErrors({ ...errors, otpCode: '' });
    } catch (err: any) {
      setOtpVerified(false);
      setErrors({ ...errors, otpCode: err.response?.data?.message || 'Invalid OTP' });
    } finally {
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

  const handleRegister = async () => {
    const newErrors: Record<string, string> = {};
    if (!fullName.trim()) newErrors.fullName = t('name_required');
    if (!isValidPhone(mobileNumber)) {
      newErrors.mobileNumber = mobileNumber ? 'Enter a valid 10-digit mobile number' : t('mobile_required');
    }
    if (email && !isValidEmail) newErrors.email = 'Enter a valid email address or leave it blank';
    if (!otpCode) newErrors.otpCode = t('otp_required');
    else if (!otpVerified) newErrors.otpCode = 'Please verify your OTP before continuing.';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    try {
      if (!otpUserExists) {
        await register({
          name: fullName.trim(),
          phone: mobileNumber,
          signupToken,
          ...(cleanEmail ? { email: cleanEmail } : {}),
        });
      } else if (existingSession) {
        await hydrateSession(existingSession.token, existingSession.user);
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
                {otpVerified ? '✓ Verified' : isValidPhone(mobileNumber) ? '✓ Valid Number' : 'Starts with 6–9'}
              </Text>
            </View>
            <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-sm shadow-slate-100">
              <LucideIcon name="Phone" size={18} color="#083281" className="mr-2" />
              <Text className="text-slate-400 font-semibold text-sm mr-1">+91</Text>
              <TextInput
                placeholder="10-digit mobile number"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
                maxLength={10}
                className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-1"
                value={mobileNumber}
                onChangeText={(val) => {
                  const cleaned = val.replace(/[^0-9]/g, '');
                  setMobileNumber(cleaned);
                  setErrors((prev) => ({ ...prev, mobileNumber: '' }));
                  if (cleaned !== lastSentPhoneRef.current) {
                    if (otpVerified || otpSent) {
                      setOtpVerified(false);
                      setOtpSent(false);
                      setOtpCode('');
                    }
                  }
                }}
              />
              <View className="ml-2">
                {isSendingOtp ? (
                  <View className="flex-row items-center bg-indigo-50 px-3 py-1 rounded-xl border border-indigo-200">
                    <ActivityIndicator size="small" color="#4F46E5" style={{ marginRight: 4 }} />
                    <Text className="text-[#4F46E5] text-xs font-bold">Sending...</Text>
                  </View>
                ) : otpVerified ? (
                  <View className="flex-row items-center bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200">
                    <LucideIcon name="CheckCircle2" size={13} color="#059669" style={{ marginRight: 3 }} />
                    <Text className="text-emerald-700 text-xs font-bold">Verified</Text>
                  </View>
                ) : otpSent ? (
                  <View className="flex-row items-center bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200">
                    <LucideIcon name="CheckCircle2" size={13} color="#059669" style={{ marginRight: 3 }} />
                    <Text className="text-emerald-700 text-xs font-bold">Sent</Text>
                  </View>
                ) : isValidPhone(mobileNumber) ? (
                  <TouchableOpacity
                    onPress={() => handleSendOTP()}
                    disabled={isSendingOtp}
                    className="bg-[#083281] px-3 py-1 rounded-xl active:bg-[#083281]/90"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text className="text-white text-xs font-bold">Send OTP</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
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

          {/* OTP Verification */}
          <View>
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-slate-700 font-bold text-sm">{t('otp_code')}</Text>
              <TouchableOpacity
                onPress={() => handleSendOTP()}
                disabled={otpVerified || isSendingOtp || isLoading}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                className={`flex-row items-center px-3 py-1.5 rounded-xl border ${
                  otpVerified
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-indigo-50 border-indigo-200 active:bg-indigo-100'
                }`}
              >
                {isSendingOtp ? (
                  <ActivityIndicator size="small" color="#4F46E5" style={{ marginRight: 5 }} />
                ) : (
                  <LucideIcon
                    name={otpVerified ? "CheckCircle2" : otpSent ? "RotateCcw" : "Send"}
                    size={13}
                    color={otpVerified ? '#059669' : '#4F46E5'}
                    style={{ marginRight: 5 }}
                  />
                )}
                <Text className={`text-xs font-bold ${otpVerified ? 'text-emerald-700' : 'text-[#4F46E5]'}`}>
                  {isSendingOtp
                    ? 'Sending...'
                    : otpVerified
                      ? 'Verified'
                      : otpSent
                        ? t('resend')
                        : t('send_otp')}
                </Text>
              </TouchableOpacity>
            </View>
            <OtpBoxInput
              length={6}
              value={otpCode}
              editable={!otpVerified}
              onChangeText={(val) => {
                setOtpCode(val);
                setErrors({ ...errors, otpCode: '' });
                if (otpVerified) setOtpVerified(false);
              }}
            />
            {!!errors.otpCode && (
              <Text className="text-red-500 text-xxs font-bold mt-1.5 ml-1">{errors.otpCode}</Text>
            )}
            {otpSent && !otpVerified && (
              <View className="flex-row items-center bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2 mt-2.5">
                <LucideIcon name="CheckCircle2" size={14} color="#059669" className="mr-1.5" />
                <Text className="text-emerald-700 text-xxs font-bold">
                  SMS OTP sent to +91 {mobileNumber}
                </Text>
              </View>
            )}
            {otpSent && !otpVerified && (
              <TouchableOpacity
                onPress={handleVerifyOTP}
                disabled={isVerifyingOtp || otpCode.length !== 6}
                className={`mt-2.5 py-3 rounded-2xl items-center ${otpCode.length === 6 ? 'bg-[#083281] active:scale-95' : 'bg-slate-100'}`}
              >
                <Text className={`font-extrabold text-xs ${otpCode.length === 6 ? 'text-white' : 'text-slate-400'}`}>
                  {isVerifyingOtp ? 'Verifying...' : 'Verify OTP'}
                </Text>
              </TouchableOpacity>
            )}
            {otpVerified && (
              <View className="flex-row items-center mt-1.5 ml-1">
                <LucideIcon name="CheckCircle2" size={14} color="#059669" className="mr-1" />
                <Text className="text-emerald-600 text-xxs font-bold"> OTP Verified</Text>
              </View>
            )}
          </View>

          {/* Submit */}
          <TouchableOpacity
            onPress={handleRegister}
            disabled={isLoading}
            className={`rounded-2xl py-4 items-center justify-center mt-6 shadow-md shadow-blue-900/10 active:scale-[0.98] ${isLoading ? 'bg-[#083281]/80' : 'bg-[#083281]'}`}
          >
            <Text className="text-white font-extrabold text-base">
              {isLoading ? 'Creating...' : t('create_account')}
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
