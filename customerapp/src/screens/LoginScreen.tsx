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
import apiClient, { googleLogin } from '../api/client';
import { signInWithGoogle } from '../lib/googleAuth';
import { OtpBoxInput } from '../components/OtpBoxInput';
import { GoogleIcon } from '../components/GoogleIcon';

export const LoginScreen: React.FC<RootStackScreenProps<'Login'>> = ({ navigation }) => {
  const { width: screenWidth, layout, isTablet } = useResponsive();
  const insets = useSafeAreaInsets();

  // Sign-in is mobile number + SMS OTP only — no password.
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const lastSentPhoneRef = useRef<string>('');

  const { t } = useTranslation();
  const { login, hydrateSession } = useStore(
    useShallow((state) => ({ login: state.login, hydrateSession: state.hydrateSession }))
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Validate 10-digit Indian mobile number
  const isValidPhone = (p: string) => /^[6-9]\d{9}$/.test(p.trim());

  // 60-second resend cooldown
  useEffect(() => {
    if (otpTimer <= 0) return;
    const id = setInterval(() => setOtpTimer((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(id);
  }, [otpTimer > 0]);

  const handleSendOTP = async (targetPhone?: string) => {
    if (otpTimer > 0 || isSendingOtp) return;
    const phone = (targetPhone || phoneNumber).trim();
    if (!isValidPhone(phone)) {
      setErrors((prev) => ({ ...prev, phoneNumber: 'Enter a valid 10-digit mobile number (starts with 6–9)' }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.phoneNumber;
      return next;
    });
    setIsSendingOtp(true);
    try {
      await apiClient.post('/auth/send-otp', { phone });
      setOtpSent(true);
      setOtpTimer(60);
      lastSentPhoneRef.current = phone;
      Alert.alert('OTP Sent', `A 6-digit verification code has been sent to +91 ${phone} via SMS.`);
    } catch (err: any) {
      lastSentPhoneRef.current = '';
      Alert.alert('Error Sending OTP', err.response?.data?.message || err.message);
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Auto-send OTP once a valid 10-digit phone number is entered
  useEffect(() => {
    const cleanPhone = phoneNumber.trim();
    if (
      isValidPhone(cleanPhone) &&
      cleanPhone !== lastSentPhoneRef.current &&
      otpTimer === 0 &&
      !isSendingOtp &&
      !isLoading
    ) {
      handleSendOTP(cleanPhone);
    }
  }, [phoneNumber]);

  const handleLogin = async () => {
    const newErrors: Record<string, string> = {};
    const phone = phoneNumber.trim();

    if (!isValidPhone(phone)) {
      newErrors.phoneNumber = 'Enter a valid 10-digit mobile number';
    }
    if (!otpCode || otpCode.length < 6) {
      newErrors.otpCode = t('otp_required') || 'Enter the 6-digit OTP';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    try {
      // verify-otp returns token+user directly for an existing account
      const res = await login({ phone, otp: otpCode.trim() });
      if (res && res.exists === false) {
        Alert.alert('Account Not Found', 'No account found for this number. Please register first.');
        navigation.navigate('Register');
        return;
      }
      navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'HomeTab' } }] });
    } catch (error: any) {
      Alert.alert('Login Failed', error.response?.data?.message || error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const accessToken = await signInWithGoogle();
      const response = await googleLogin(accessToken);
      if (response.exists === false) {
        Alert.alert('Account Not Found', 'No account found for this Google email. Please register first.');
        navigation.navigate('Register');
      } else if (response.token && response.user) {
        await hydrateSession(response.token, response.user);
        navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'HomeTab' } }] });
      }
    } catch (err: any) {
      if (err?.message !== 'Google Sign-In was cancelled') {
        Alert.alert('Google Sign-In Failed', err?.response?.data?.message || err?.message || 'Please try again.');
      }
    } finally {
      setGoogleLoading(false);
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

        <View className="px-6 mt-6 space-y-5">

          <View className="mb-2">
            <Text className="text-2xl font-extrabold text-slate-800">
              {t('welcome_back')}
            </Text>
            <Text className="text-slate-400 text-xs font-semibold mt-1">
              Enter your mobile number to receive an OTP
            </Text>
          </View>

          {/* Phone Number Field */}
          <View>
            <View className="flex-row items-center justify-between mb-1.5">
              <Text className="text-slate-700 font-bold text-sm">Mobile Number</Text>
              <Text className="text-slate-400 text-xxs font-medium">
                {isValidPhone(phoneNumber) ? '✓ Valid 10-digit number' : 'Starts with 6–9'}
              </Text>
            </View>
            <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3 shadow-sm shadow-slate-100">
              <LucideIcon name="Phone" size={18} color="#083281" className="mr-2" />
              <Text className="text-slate-400 font-semibold text-sm mr-1">+91</Text>
              <TextInput
                placeholder="Enter 10-digit mobile number"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
                maxLength={10}
                className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-1"
                value={phoneNumber}
                onChangeText={(val) => {
                  const cleaned = val.replace(/[^0-9]/g, '');
                  setPhoneNumber(cleaned);
                  setErrors((prev) => ({ ...prev, phoneNumber: '' }));
                  // Changing phone invalidates any sent OTP
                  if (cleaned !== lastSentPhoneRef.current) {
                    if (otpSent || otpCode) {
                      setOtpSent(false);
                      setOtpCode('');
                      setOtpTimer(0);
                    }
                  }
                }}
              />
              <View className="ml-2">
                {isSendingOtp ? (
                  <View className="flex-row items-center bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-200">
                    <ActivityIndicator size="small" color="#4F46E5" style={{ marginRight: 5 }} />
                    <Text className="text-[#4F46E5] text-xs font-bold">Sending...</Text>
                  </View>
                ) : otpSent ? (
                  <View className="flex-row items-center bg-emerald-50 px-2.5 py-1.5 rounded-xl border border-emerald-200">
                    <LucideIcon name="CheckCircle2" size={14} color="#059669" style={{ marginRight: 4 }} />
                    <Text className="text-emerald-700 text-xs font-bold">Sent</Text>
                  </View>
                ) : isValidPhone(phoneNumber) ? (
                  <TouchableOpacity
                    onPress={() => handleSendOTP()}
                    disabled={isSendingOtp}
                    className="bg-[#083281] px-3.5 py-1.5 rounded-xl active:bg-[#083281]/90"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text className="text-white text-xs font-bold">Send OTP</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
            {!!errors.phoneNumber && (
              <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.phoneNumber}</Text>
            )}
          </View>

          {/* OTP Row */}
          <View>
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-slate-700 font-bold text-sm">{t('otp_code')}</Text>
              <TouchableOpacity
                onPress={() => handleSendOTP()}
                disabled={otpTimer > 0 || isSendingOtp || isLoading}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                className={`flex-row items-center px-3 py-1.5 rounded-xl border ${
                  otpTimer > 0
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-indigo-50 border-indigo-200 active:bg-indigo-100'
                }`}
              >
                {isSendingOtp ? (
                  <ActivityIndicator size="small" color="#4F46E5" style={{ marginRight: 5 }} />
                ) : (
                  <LucideIcon
                    name={otpSent ? "RotateCcw" : "Send"}
                    size={13}
                    color={otpTimer > 0 ? '#94a3b8' : '#4F46E5'}
                    style={{ marginRight: 5 }}
                  />
                )}
                <Text className={`text-xs font-bold ${otpTimer > 0 ? 'text-slate-400' : 'text-[#4F46E5]'}`}>
                  {isSendingOtp
                    ? 'Sending...'
                    : otpTimer > 0
                      ? `${t('resend')} (${otpTimer}s)`
                      : (otpSent ? t('resend') : t('send_otp'))}
                </Text>
              </TouchableOpacity>
            </View>

            <OtpBoxInput
              length={6}
              value={otpCode}
              onChangeText={(val) => {
                setOtpCode(val);
                setErrors((prev) => ({ ...prev, otpCode: '' }));
              }}
            />
            {!!errors.otpCode && (
              <Text className="text-red-500 text-xxs font-bold mt-1.5 ml-1">{errors.otpCode}</Text>
            )}
            {otpSent && (
              <View className="flex-row items-center bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2 mt-2.5">
                <LucideIcon name="CheckCircle2" size={14} color="#059669" className="mr-1.5" />
                <Text className="text-emerald-700 text-xxs font-bold">
                  OTP sent to +91 {phoneNumber} via SMS
                </Text>
              </View>
            )}
          </View>

          {/* Login Button */}
          <TouchableOpacity
            onPress={handleLogin}
            disabled={isLoading}
            className={`rounded-2xl py-4 items-center justify-center mt-2 shadow-md shadow-blue-900/10 active:scale-[0.98] ${isLoading ? 'bg-[#083281]/80' : 'bg-[#083281]'}`}
          >
            <Text className="text-white font-extrabold text-base">
              {isLoading ? 'Please wait...' : 'Log In with OTP'}
            </Text>
          </TouchableOpacity>

          <View className="flex-row items-center my-4">
            <View className="flex-grow h-px bg-slate-200/60" />
            <Text className="text-slate-400 text-[10px] font-extrabold mx-3 tracking-wider">Or</Text>
            <View className="flex-grow h-px bg-slate-200/60" />
          </View>

          <TouchableOpacity
            onPress={handleGoogleSignIn}
            disabled={isLoading || googleLoading}
            className="flex-row items-center justify-center border border-slate-200/80 rounded-2xl py-4 bg-white shadow-sm shadow-slate-100 active:scale-[0.98] active:bg-slate-50"
          >
            <GoogleIcon size={18} />
            <Text className="text-slate-600 font-bold text-sm ml-2.5">
              {googleLoading ? 'Signing in…' : 'Continue with Google'}
            </Text>
          </TouchableOpacity>

          <View className="flex-row items-center justify-center mt-4">
            <Text className="text-slate-400 text-xs font-semibold">{t('dont_have_account')}</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text className="text-[#083281] font-bold text-xs"> {t('create_account')}</Text>
            </TouchableOpacity>
          </View>

        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
};

export default LoginScreen;
