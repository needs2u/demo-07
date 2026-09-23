import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Platform, Alert, Image } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useResponsive } from '../lib/useResponsive';
import apiClient, { googleLogin } from '../api/client';
import { signInWithGoogle } from '../lib/googleAuth';

export const LoginScreen: React.FC<RootStackScreenProps<'Login'>> = ({ navigation }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const insets = useSafeAreaInsets();
  const [emailAddress, setEmailAddress] = useState('');
  const [loginMode, setLoginMode] = useState<'password' | 'otp'>('password');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);
  const [confirmation, setConfirmation] = useState<any>(null);

  const { t } = useTranslation();
  const { login, hydrateSession } = useStore(
    useShallow((state) => ({ login: state.login, hydrateSession: state.hydrateSession }))
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Opens Google's consent screen via Supabase Auth (see lib/googleAuth.ts),
  // then exchanges the resulting Supabase session for our own app JWT via
  // /auth/google-login — same "exists / doesn't exist" contract as the
  // email/OTP flow above.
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
        // reset (not navigate) so Login/Splash are removed from the stack —
        // otherwise a swipe-back gesture pops back to the login screen.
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

  const handleSendOTP = async () => {
    if (!emailAddress) {
      setErrors({ emailAddress: t('email_required') || 'Email address is required' });
      return;
    }
    setErrors({});
    setIsLoading(true);
    try {
      console.log(`[Twilio Auth] Sending OTP to ${emailAddress}...`);
      await apiClient.post('/auth/send-otp', { email: emailAddress });
      setOtpSent(true);
      setOtpTimer(60);
      Alert.alert(t('verification_sent'), t('verification_sent_msg'));
    } catch (err: any) {
      console.warn("OTP failed:", err.message);
      setOtpSent(true);
      setOtpTimer(60);
      Alert.alert("Error Sending OTP", `Error: ${err.message}. If this is a Network Error, ensure you rebuilt the app with the new backend URL.`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async () => {
    const newErrors: Record<string, string> = {};
    if (!emailAddress) newErrors.emailAddress = t('email_required') || 'Email address is required';
    
    if (loginMode === 'password') {
      if (!password) newErrors.password = t('password_required');
    } else {
      if (!otpCode) newErrors.otpCode = t('otp_required');
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    try {
      let res: any;
      if (loginMode === 'password') {
        res = await login({
          email: emailAddress,
          password: password,
        });
      } else {
        res = await login({ email: emailAddress, otp: otpCode });
      }

      if (res && res.exists === false) {
        Alert.alert("Account Not Found", "Please register your account first.");
        navigation.navigate('Register');
        return;
      }

      // reset (not navigate) so Login/Splash are removed from the stack —
      // otherwise a swipe-back gesture pops back to the login screen.
      navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'HomeTab' } }] });
    } catch (error: any) {
      const reqUrl = error.config?.url || '';
      const reqBaseUrl = error.config?.baseURL || '';
      Alert.alert('Login Failed', `URL: ${reqBaseUrl}${reqUrl}\n\nMessage: ${error.response?.data?.message || error.message}`);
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
          // Was a flat 40 — not enough clearance above the system gesture
          // bar on devices with a taller one, so the login button rendered
          // partially behind/under it instead of clear above it.
          paddingBottom: 40 + insets.bottom,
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
              style={{ width: isTablet ? layout.maxContentWidth : screenWidth, height: 210, resizeMode: 'contain' }} 
            />
          </View>

          <View className="px-6 mt-6 space-y-5">
            
            <View className="mb-2">
              <Text className="text-2xl font-extrabold text-slate-800">
                {t('welcome_back')}
              </Text>
              <Text className="text-slate-400 text-xs font-semibold mt-1">
                {t('sign_in_desc')}
              </Text>
            </View>

            <View>
              <Text className="text-slate-700 font-bold text-sm mb-1.5">{t('email_address') || 'Email Address'}</Text>
              <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm shadow-slate-100">
                <LucideIcon name="Mail" size={18} color="#083281" className="mr-3" />
                <TextInput
                  placeholder="name@example.com"
                  placeholderTextColor="#94a3b8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-3.5"
                  value={emailAddress}
                  onChangeText={(val) => {
                    setEmailAddress(val);
                    setErrors({ ...errors, emailAddress: '' });
                  }}
                />
              </View>
              {!!errors.emailAddress && (
                <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.emailAddress}</Text>
              )}
            </View>

            <View className="flex-row bg-slate-100/80 p-1.5 rounded-[20px] border border-slate-200/60 mt-2">
              <TouchableOpacity
                onPress={() => {
                  setLoginMode('password');
                  setErrors({});
                }}
                className={`flex-1 py-3 rounded-2xl items-center justify-center ${
                  loginMode === 'password' ? 'bg-white shadow-sm border border-slate-100/50' : ''
                }`}
              >
                <Text className={`text-xs font-bold ${
                  loginMode === 'password' ? 'text-[#083281]' : 'text-slate-500'
                }`}>
                  {t('use_password')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setLoginMode('otp');
                  setErrors({});
                }}
                className={`flex-1 py-3 rounded-2xl items-center justify-center ${
                  loginMode === 'otp' ? 'bg-white shadow-sm border border-slate-100/50' : ''
                }`}
              >
                <Text className={`text-xs font-bold ${
                  loginMode === 'otp' ? 'text-[#083281]' : 'text-slate-500'
                }`}>
                  {t('use_otp_code')}
                </Text>
              </TouchableOpacity>
            </View>

            {loginMode === 'password' && (
              <View>
                <Text className="text-slate-700 font-bold text-sm mb-1.5">{t('password')}</Text>
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm shadow-slate-100">
                  <LucideIcon name="Lock" size={18} color="#083281" className="mr-3" />
                  <TextInput
                    placeholder="••••••••"
                    placeholderTextColor="#94a3b8"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-3.5"
                    value={password}
                    onChangeText={(val) => {
                      setPassword(val);
                      setErrors({ ...errors, password: '' });
                    }}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} className="p-1">
                    <LucideIcon name={showPassword ? "EyeOff" : "Eye"} size={16} color="#94a3b8" />
                  </TouchableOpacity>
                </View>
                {!!errors.password && (
                  <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.password}</Text>
                )}
              </View>
            )}

            {loginMode === 'otp' && (
              <View>
                <Text className="text-slate-700 font-bold text-sm mb-1.5">{t('otp_code')}</Text>
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl pl-4 pr-2.5 py-3.5 shadow-sm shadow-slate-100">
                  <LucideIcon name="ShieldCheck" size={18} color="#083281" className="mr-3" />
                  <TextInput
                    placeholder={t('enter_otp')}
                    placeholderTextColor="#94a3b8"
                    keyboardType="number-pad"
                    maxLength={6}
                    className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-3.5"
                    value={otpCode}
                    onChangeText={(val) => {
                      setOtpCode(val);
                      setErrors({ ...errors, otpCode: '' });
                    }}
                  />
                  <TouchableOpacity 
                    onPress={handleSendOTP}
                    className="bg-blue-50 border border-[#083281]/20 px-3.5 py-2 rounded-xl shadow-xs active:scale-95"
                  >
                    <Text className="text-[#083281] text-xxs font-extrabold">
                      {otpSent ? t('resend') : t('send_otp')}
                    </Text>
                  </TouchableOpacity>
                </View>
                {!!errors.otpCode && (
                  <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.otpCode}</Text>
                )}
                {otpSent && (
                  <Text className="text-emerald-600 text-xxs font-bold mt-1.5 ml-1">
                    {t('otp_sent_success')}
                  </Text>
                )}
              </View>
            )}

            <TouchableOpacity
              onPress={handleLogin}
              disabled={isLoading}
              className={`rounded-2xl py-4 items-center justify-center mt-6 shadow-md shadow-blue-900/10 active:scale-[0.98] ${isLoading ? 'bg-[#083281]/80' : 'bg-[#083281]'}`}
            >
              <Text className="text-white font-extrabold text-base uppercase tracking-wider">
                {isLoading ? 'LOGGING IN...' : t('log_in')}
              </Text>
            </TouchableOpacity>

            <View className="flex-row items-center my-4">
              <View className="flex-grow h-px bg-slate-200/60" />
              <Text className="text-slate-400 text-[10px] font-extrabold mx-3 uppercase tracking-wider">Or Sign In With</Text>
              <View className="flex-grow h-px bg-slate-200/60" />
            </View>

            <TouchableOpacity
              onPress={handleGoogleSignIn}
              disabled={isLoading || googleLoading}
              className="flex-row items-center justify-center border border-slate-200/80 rounded-2xl py-4 bg-white shadow-sm shadow-slate-100 active:scale-[0.98] active:bg-slate-50"
            >
              <Text className="text-slate-600 font-bold text-sm">
                {googleLoading ? 'Signing in…' : 'Sign in with Google'}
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
