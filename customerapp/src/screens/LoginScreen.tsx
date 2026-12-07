import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';
import { Image } from 'expo-image';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { BackButton } from '../components/BackButton';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useResponsive } from '../lib/useResponsive';
import apiClient, { googleLogin, isNoReplyError, OTP_SEND_TIMEOUT_MS } from '../api/client';
import { signInWithGoogle } from '../lib/googleAuth';
import { OtpBoxInput } from '../components/OtpBoxInput';
import { OtpStatus, OtpStatusRow, PhoneNumberInput } from '../components/PhoneOtpControls';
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
      await apiClient.post('/auth/send-otp', { phone }, { timeout: OTP_SEND_TIMEOUT_MS });
      setOtpSent(true);
      setOtpTimer(60);
      lastSentPhoneRef.current = phone;
    } catch (err: any) {
      if (isNoReplyError(err)) {
        // No answer in time: the text may well still arrive (the server
        // keeps going), so treat it as sent rather than failed.
        setOtpSent(true);
        setOtpTimer(60);
        lastSentPhoneRef.current = phone;
        Alert.alert(
          'Code on its way',
          `Sending is taking longer than usual. If an SMS arrives on +91 ${phone}, enter the code. If nothing arrives in a minute, tap Resend.`
        );
      } else {
        lastSentPhoneRef.current = '';
        Alert.alert('Error Sending OTP', err.response?.data?.message || err.message);
      }
    } finally {
      setIsSendingOtp(false);
    }
  };

  // The code is only sent when "Send OTP" is tapped (it used to go out as soon
  // as 10 digits were typed). The code boxes appear from that tap on, so the
  // SMS reader is already listening when the text arrives.
  const otpStarted = otpSent || isSendingOtp;
  const otpStatus: OtpStatus = isSendingOtp ? 'sending' : otpSent ? 'sent' : 'idle';

  // Signs in by itself once all 6 digits are in, whether read from the SMS,
  // pasted or typed. Each code is tried once, so a wrong one doesn't loop.
  const triedCodeRef = useRef('');
  useEffect(() => {
    if (otpSent && otpCode.length === 6 && otpCode !== triedCodeRef.current && !isLoading) {
      triedCodeRef.current = otpCode;
      handleLogin();
    }
  }, [otpCode, otpSent]); // eslint-disable-line react-hooks/exhaustive-deps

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
              {otpStarted ? 'Enter the 6-digit code we sent you' : 'Enter your mobile number and tap Send OTP'}
            </Text>
          </View>

          {/* Phone Number Field */}
          <View>
            <View className="flex-row items-center justify-between mb-1.5">
              <Text className="text-slate-700 font-bold text-sm">Mobile Number</Text>
              <Text className="text-slate-400 text-xxs font-medium">
                {isValidPhone(phoneNumber) ? '' : 'Starts with 6–9'}
              </Text>
            </View>
            <PhoneNumberInput
              value={phoneNumber}
              status={otpStatus}
              canSend={false}
              showSendButton={false}
              onSend={() => handleSendOTP()}
              onChangeText={(cleaned) => {
                setPhoneNumber(cleaned);
                setErrors((prev) => ({ ...prev, phoneNumber: '' }));
                // Changing phone invalidates any sent OTP
                if (cleaned !== lastSentPhoneRef.current) {
                  if (otpSent || otpCode) {
                    setOtpSent(false);
                    setOtpCode('');
                    setOtpTimer(0);
                    triedCodeRef.current = '';
                  }
                }
              }}
            />
            {!!errors.phoneNumber && (
              <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.phoneNumber}</Text>
            )}
          </View>

          {/* OTP boxes: only after Send OTP. Filled from the SMS by itself
              (Android asks "Allow … to read this message?", iPhone offers
              the code above the keyboard), then sign-in happens by itself. */}
          {otpStarted ? (
            <View>
              <Text className="text-slate-700 font-bold text-sm mb-2">{t('otp_code')}</Text>

              <OtpBoxInput
                length={6}
                value={otpCode}
                autoFocus
                onChangeText={(val) => {
                  setOtpCode(val);
                  setErrors((prev) => ({ ...prev, otpCode: '' }));
                }}
              />
              {!!errors.otpCode && (
                <Text className="text-red-500 text-xxs font-bold mt-1.5 ml-1">{errors.otpCode}</Text>
              )}
              <OtpStatusRow phone={phoneNumber} status={isLoading ? 'verifying' : otpStatus} secondsLeft={otpTimer} onResend={() => { setOtpCode(''); triedCodeRef.current = ''; handleSendOTP(); }} />
            </View>
          ) : null}

          {/* Send OTP first; once sent, the same place logs in (also done
              by itself when the code is filled). */}
          <TouchableOpacity
            onPress={otpStarted ? handleLogin : () => handleSendOTP()}
            disabled={isLoading || isSendingOtp}
            className={`rounded-2xl py-4 items-center justify-center mt-2 shadow-md shadow-blue-900/10 active:scale-[0.98] ${isLoading || isSendingOtp ? 'bg-[#083281]/80' : 'bg-[#083281]'}`}
          >
            <Text className="text-white font-extrabold text-base">
              {isSendingOtp ? 'Sending OTP...' : !otpStarted ? 'Send OTP' : isLoading ? 'Logging in...' : 'Log In with OTP'}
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
