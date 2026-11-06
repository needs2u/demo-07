import React, { useState, useEffect } from 'react';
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
import apiClient, { googleLogin } from '../api/client';
import { signInWithGoogle } from '../lib/googleAuth';
import { OtpBoxInput } from '../components/OtpBoxInput';
import { GoogleIcon } from '../components/GoogleIcon';

// The line under the chosen sign-in tab, and its icon.
const TAB_ACTIVE = '#4F46E5';

export const LoginScreen: React.FC<RootStackScreenProps<'Login'>> = ({ navigation }) => {
  const { width: screenWidth, layout, isTablet } = useResponsive();
  const insets = useSafeAreaInsets();

  // Phone number is the only identifier — email removed from login flow.
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loginMode, setLoginMode] = useState<'password' | 'otp'>('password');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);

  // Forgot / reset password state
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [wantsResetPassword, setWantsResetPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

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

  const handleSendOTP = async () => {
    if (otpTimer > 0) return;
    const phone = phoneNumber.trim();
    if (!isValidPhone(phone)) {
      setErrors({ phoneNumber: 'Enter a valid 10-digit mobile number (starts with 6–9)' });
      return;
    }
    setErrors({});
    setIsLoading(true);
    try {
      await apiClient.post('/auth/send-otp', { phone });
      setOtpSent(true);
      setOtpTimer(60);
      Alert.alert('OTP Sent', 'A 6-digit verification code has been sent to your mobile number via SMS.');
    } catch (err: any) {
      Alert.alert('Error Sending OTP', err.response?.data?.message || err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setLoginMode('otp');
    setForgotPasswordMode(true);
    setErrors({});
    const phone = phoneNumber.trim();
    if (isValidPhone(phone)) {
      await handleSendOTP();
    } else {
      Alert.alert(
        'Forgot Password?',
        'Enter your registered mobile number above and tap "Send OTP" to receive a code.',
        [{ text: 'OK' }]
      );
    }
  };

  const handleLogin = async () => {
    const newErrors: Record<string, string> = {};
    const phone = phoneNumber.trim();

    if (!isValidPhone(phone)) {
      newErrors.phoneNumber = 'Enter a valid 10-digit mobile number';
    }
    if (loginMode === 'password') {
      if (!password) newErrors.password = t('password_required');
    } else {
      if (!otpCode || otpCode.length < 6) {
        newErrors.otpCode = t('otp_required') || 'Enter the 6-digit OTP';
      }
      if (wantsResetPassword) {
        if (!newPassword) newErrors.newPassword = 'New password is required';
        else if (newPassword.length < 6) newErrors.newPassword = 'Password must be at least 6 characters';
        if (!confirmNewPassword) newErrors.confirmNewPassword = 'Confirm your new password';
        else if (newPassword !== confirmNewPassword) newErrors.confirmNewPassword = 'Passwords do not match';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    try {
      if (loginMode === 'password') {
        await login({ phone, password });
      } else if (wantsResetPassword) {
        // Reset password via OTP
        await apiClient.post('/auth/reset-password', {
          phone,
          otp: otpCode.trim(),
          newPassword,
        });
        await login({ phone, password: newPassword });
        Alert.alert('Success', 'Password updated successfully! Welcome back.');
      } else {
        // OTP login — verify-otp returns token+user directly
        const res = await login({ phone, otp: otpCode.trim() });
        if (res && res.exists === false) {
          Alert.alert('Account Not Found', 'No account found for this number. Please register first.');
          navigation.navigate('Register');
          return;
        }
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
              {loginMode === 'password' ? t('sign_in_desc') : 'Enter your mobile number to receive an OTP'}
            </Text>
          </View>

          {/* How to sign in: plain text tabs with a line under the chosen one,
              above the fields they decide. */}
          <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', marginBottom: 4 }}>
            {([
              { mode: 'password', label: t('use_password'), icon: 'Lock' },
              { mode: 'otp', label: t('use_otp_code'), icon: 'Smartphone' },
            ] as const).map((tab) => {
              const active = loginMode === tab.mode;
              return (
                <TouchableOpacity
                  key={tab.mode}
                  onPress={() => {
                    setLoginMode(tab.mode);
                    setErrors({});
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, marginRight: 20, marginBottom: -1, borderBottomWidth: 2, borderBottomColor: active ? TAB_ACTIVE : 'transparent' }}
                >
                  <LucideIcon name={tab.icon} size={16} color={active ? TAB_ACTIVE : '#64748b'} />
                  <Text style={{ marginLeft: 7, fontSize: 14, fontWeight: active ? '600' : '500', color: active ? '#0f172a' : '#64748b' }}>{tab.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Phone Number Field */}
          <View>
            <Text className="text-slate-700 font-bold text-sm mb-1.5">Mobile Number</Text>
            <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm shadow-slate-100">
              <LucideIcon name="Phone" size={18} color="#083281" className="mr-3" />
              <Text className="text-slate-400 font-semibold text-sm ml-1 mr-1">+91</Text>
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
                  setErrors({ ...errors, phoneNumber: '' });
                  // Changing phone invalidates any sent OTP
                  if (otpSent || otpCode) {
                    setOtpSent(false);
                    setOtpCode('');
                    setOtpTimer(0);
                  }
                }}
              />
            </View>
            {!!errors.phoneNumber && (
              <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.phoneNumber}</Text>
            )}
          </View>

          {loginMode === 'password' && (
            <View>
              <View className="flex-row items-center justify-between mb-1.5">
                <Text className="text-slate-700 font-bold text-sm">{t('password')}</Text>
                <TouchableOpacity
                  onPress={handleForgotPassword}
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text className="text-xs font-bold text-[#083281]">Forgot Password?</Text>
                </TouchableOpacity>
              </View>
              <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm shadow-slate-100">
                <LucideIcon name="Lock" size={18} color="#083281" className="mr-3" />
                <TextInput
                  placeholder="••••••••"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-3.5"
                  value={password}
                  onChangeText={(val) => { setPassword(val); setErrors({ ...errors, password: '' }); }}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} className="p-1">
                  <LucideIcon name={showPassword ? "EyeOff" : "Eye"} size={16} color="#94a3b8" />
                </TouchableOpacity>
              </View>
              {!!errors.password && (
                <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.password}</Text>
              )}

              <TouchableOpacity
                onPress={handleForgotPassword}
                activeOpacity={0.7}
                className="mt-2.5 flex-row items-center justify-end"
              >
                <Text className="text-xs font-medium text-slate-500">
                  Trouble remembering?{' '}
                  <Text className="font-bold text-[#083281] underline">Log in with OTP</Text>
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Forgot password info banner */}
          {loginMode === 'otp' && forgotPasswordMode && (
            <View className="bg-blue-50/90 border border-blue-200/80 rounded-2xl p-3.5 flex-row items-start shadow-sm shadow-blue-500/5">
              <View className="w-8 h-8 rounded-full bg-blue-100 items-center justify-center mr-3 mt-0.5">
                <LucideIcon name="ShieldCheck" size={16} color="#083281" />
              </View>
              <View className="flex-1">
                <Text className="text-xs font-bold text-[#083281]">Forgot Password?</Text>
                <Text className="text-xxs text-slate-600 font-medium mt-0.5 leading-4">
                  {otpSent
                    ? 'Enter the OTP sent to your mobile and optionally set a new password.'
                    : 'Enter your mobile number and tap "Send OTP" to verify.'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => { setForgotPasswordMode(false); setWantsResetPassword(false); }}
                className="p-1 -mr-1"
              >
                <LucideIcon name="X" size={14} color="#64748b" />
              </TouchableOpacity>
            </View>
          )}

          {/* OTP Row */}
          {loginMode === 'otp' && (
            <View>
              <View className="flex-row items-center justify-between mb-1.5">
                <Text className="text-slate-700 font-bold text-sm">{t('otp_code')}</Text>
                <TouchableOpacity onPress={handleSendOTP} disabled={otpTimer > 0 || isLoading}>
                  <Text className={`text-xs font-extrabold ${otpTimer > 0 ? 'text-slate-400' : 'text-[#083281]'}`}>
                    {otpTimer > 0 ? `${t('resend')} (${otpTimer}s)` : (otpSent ? t('resend') : t('send_otp'))}
                  </Text>
                </TouchableOpacity>
              </View>

              <OtpBoxInput
                length={6}
                value={otpCode}
                onChangeText={(val) => {
                  setOtpCode(val);
                  setErrors({ ...errors, otpCode: '' });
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

              {/* Reset password checkbox */}
              <TouchableOpacity
                onPress={() => setWantsResetPassword(!wantsResetPassword)}
                activeOpacity={0.7}
                className="flex-row items-center mt-3.5 py-1"
              >
                <View className={`w-4 h-4 rounded border mr-2 items-center justify-center ${wantsResetPassword ? 'bg-[#083281] border-[#083281]' : 'border-slate-300 bg-white'}`}>
                  {wantsResetPassword && <LucideIcon name="Check" size={12} color="#ffffff" />}
                </View>
                <Text className="text-xs font-semibold text-slate-700">
                  Also set a new password with this OTP
                </Text>
              </TouchableOpacity>

              {wantsResetPassword && (
                <View className="mt-3 space-y-3">
                  <View>
                    <Text className="text-slate-700 font-bold text-xs mb-1.5">New Password</Text>
                    <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3 shadow-sm shadow-slate-100">
                      <LucideIcon name="Lock" size={16} color="#083281" className="mr-2" />
                      <TextInput
                        placeholder="Min 6 characters"
                        placeholderTextColor="#94a3b8"
                        secureTextEntry={!showNewPassword}
                        autoCapitalize="none"
                        className="flex-1 text-slate-700 font-semibold text-xs p-0 ml-3"
                        value={newPassword}
                        onChangeText={(val) => { setNewPassword(val); setErrors({ ...errors, newPassword: '' }); }}
                      />
                      <TouchableOpacity onPress={() => setShowNewPassword(!showNewPassword)} className="p-1">
                        <LucideIcon name={showNewPassword ? "EyeOff" : "Eye"} size={14} color="#94a3b8" />
                      </TouchableOpacity>
                    </View>
                    {!!errors.newPassword && (
                      <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.newPassword}</Text>
                    )}
                  </View>

                  <View>
                    <Text className="text-slate-700 font-bold text-xs mb-1.5">Confirm New Password</Text>
                    <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3 shadow-sm shadow-slate-100">
                      <LucideIcon name="Lock" size={16} color="#083281" className="mr-2" />
                      <TextInput
                        placeholder="Re-enter new password"
                        placeholderTextColor="#94a3b8"
                        secureTextEntry={!showNewPassword}
                        autoCapitalize="none"
                        className="flex-1 text-slate-700 font-semibold text-xs p-0 ml-3"
                        value={confirmNewPassword}
                        onChangeText={(val) => { setConfirmNewPassword(val); setErrors({ ...errors, confirmNewPassword: '' }); }}
                      />
                    </View>
                    {!!errors.confirmNewPassword && (
                      <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.confirmNewPassword}</Text>
                    )}
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Login Button */}
          <TouchableOpacity
            onPress={handleLogin}
            disabled={isLoading}
            className={`rounded-2xl py-4 items-center justify-center mt-2 shadow-md shadow-blue-900/10 active:scale-[0.98] ${isLoading ? 'bg-[#083281]/80' : 'bg-[#083281]'}`}
          >
            <Text className="text-white font-extrabold text-base">
              {isLoading
                ? 'Please wait...'
                : loginMode === 'password'
                  ? t('log_in')
                  : wantsResetPassword
                    ? 'Reset Password & Log In'
                    : 'Log In with OTP'
              }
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
