import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching,
// consistent with the rest of the app's image usage.
import { Image } from 'expo-image';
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
import { OtpBoxInput } from '../components/OtpBoxInput';
import { GoogleIcon } from '../components/GoogleIcon';

// The line under the chosen sign-in tab, and its icon.
const TAB_ACTIVE = '#4F46E5';

export const LoginScreen: React.FC<RootStackScreenProps<'Login'>> = ({ navigation }) => {
  const { width: screenWidth, layout, isTablet } = useResponsive();
  const insets = useSafeAreaInsets();
  const [emailAddress, setEmailAddress] = useState('');
  const [loginMode, setLoginMode] = useState<'password' | 'otp'>('password');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);
  const [] = useState<any>(null);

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

  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [wantsResetPassword, setWantsResetPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // otpTimer counted down nowhere before — the resend button had no
  // disabled/cooldown state at all, so a stray double-tap silently
  // re-requested a new OTP (overwriting the still-valid one server-side)
  // while the user kept looking at (and trying) the code from the first
  // email, which was now guaranteed to fail.
  useEffect(() => {
    if (otpTimer <= 0) return;
    const id = setInterval(() => setOtpTimer((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(id);
  }, [otpTimer > 0]);

  const handleSendOTP = async (overrideEmail?: string) => {
    if (otpTimer > 0) return;
    const emailToSend = (overrideEmail || emailAddress).trim();
    if (!emailToSend) {
      setErrors({ emailAddress: t('email_required') || 'Email address is required' });
      return;
    }
    setErrors({});
    setIsLoading(true);
    try {
      await apiClient.post('/auth/send-otp', { email: emailToSend });
      setOtpSent(true);
      setOtpTimer(60);
      Alert.alert(t('verification_sent') || 'OTP Sent', t('verification_sent_msg') || 'Verification code sent to your email.');
    } catch (err: any) {
      // This used to still flip otpSent/start the resend cooldown on a
      // failed send — the OTP entry field appeared as if a code was on its
      // way even though nothing was ever sent or stored server-side, so any
      // code the user then entered was guaranteed to fail.
      console.warn("OTP failed:", err.message);
      Alert.alert("Error Sending OTP", err.response?.data?.message || err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setLoginMode('otp');
    setForgotPasswordMode(true);
    setErrors({});
    if (emailAddress.trim()) {
      await handleSendOTP(emailAddress.trim());
    } else {
      Alert.alert(
        t('forgot_password') || 'Forgot Password?',
        'Please enter your email address to receive a one-time verification code (OTP) to log in.',
        [{ text: t('ok') || 'OK' }]
      );
    }
  };

  const handleLogin = async () => {
    const newErrors: Record<string, string> = {};
    if (!emailAddress.trim()) newErrors.emailAddress = t('email_required') || 'Email address is required';
    
    if (loginMode === 'password') {
      if (!password) newErrors.password = t('password_required');
    } else {
      if (!otpCode) newErrors.otpCode = t('otp_required');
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
      if (loginMode === 'otp' && wantsResetPassword) {
        // Reset password via backend
        await apiClient.post('/auth/reset-password', {
          email: emailAddress.trim(),
          otp: otpCode.trim(),
          newPassword: newPassword,
        });
        // Log in immediately with new credentials
        await login({
          email: emailAddress.trim(),
          password: newPassword,
        });
        Alert.alert('Success', 'Password updated successfully! Welcome back.');
      } else {
        let res: any;
        if (loginMode === 'password') {
          res = await login({
            email: emailAddress.trim(),
            password: password,
          });
        } else {
          res = await login({ email: emailAddress.trim(), otp: otpCode.trim() });
        }

        if (res && res.exists === false) {
          Alert.alert("Account Not Found", "Please register your account first.");
          navigation.navigate('Register');
          return;
        }
      }

      // reset (not navigate) so Login/Splash are removed from the stack —
      // otherwise a swipe-back gesture pops back to the login screen.
      navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'HomeTab' } }] });
    } catch (error: any) {
      Alert.alert('Login Failed', error.response?.data?.message || error.message);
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
          // Math.max floor: insets.bottom itself is unreliable on some
          // Android devices (reports 0 despite a real gesture-nav area) —
          // see the same fix/reasoning in SplashScreen.tsx.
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

          <View className="px-6 mt-6 space-y-5">
            
            <View className="mb-2">
              <Text className="text-2xl font-extrabold text-slate-800">
                {t('welcome_back')}
              </Text>
              <Text className="text-slate-400 text-xs font-semibold mt-1">
                {t('sign_in_desc')}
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

            {loginMode === 'password' && (
              <View>
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text className="text-slate-700 font-bold text-sm">{t('password')}</Text>
                  <TouchableOpacity
                    onPress={handleForgotPassword}
                    activeOpacity={0.7}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text className="text-xs font-bold text-[#083281]">
                      {t('forgot_password') || 'Forgot Password?'}
                    </Text>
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

            {loginMode === 'otp' && (
              <View>
                {forgotPasswordMode && (
                  <View className="bg-blue-50/90 border border-blue-200/80 rounded-2xl p-3.5 mb-3 flex-row items-start shadow-sm shadow-blue-500/5">
                    <View className="w-8 h-8 rounded-full bg-blue-100 items-center justify-center mr-3 mt-0.5">
                      <LucideIcon name="ShieldCheck" size={16} color="#083281" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-xs font-bold text-[#083281]">
                        {t('forgot_password') || 'Forgot Password?'}
                      </Text>
                      <Text className="text-xxs text-slate-600 font-medium mt-0.5 leading-4">
                        {otpSent
                          ? 'Enter the 6-digit OTP sent to your email to log in securely without your password.'
                          : 'Enter your email address and tap "Send OTP" to receive a verification code.'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        setForgotPasswordMode(false);
                        setWantsResetPassword(false);
                      }}
                      className="p-1 -mr-1"
                    >
                      <LucideIcon name="X" size={14} color="#64748b" />
                    </TouchableOpacity>
                  </View>
                )}

                <View className="flex-row items-center justify-between mb-1.5">
                  <Text className="text-slate-700 font-bold text-sm">{t('otp_code')}</Text>
                  <TouchableOpacity onPress={() => handleSendOTP()} disabled={otpTimer > 0}>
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
                      {t('otp_sent_success')}
                    </Text>
                  </View>
                )}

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
                          onChangeText={(val) => {
                            setNewPassword(val);
                            setErrors({ ...errors, newPassword: '' });
                          }}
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
                          onChangeText={(val) => {
                            setConfirmNewPassword(val);
                            setErrors({ ...errors, confirmNewPassword: '' });
                          }}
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

            <TouchableOpacity
              onPress={handleLogin}
              disabled={isLoading}
              className={`rounded-2xl py-4 items-center justify-center mt-6 shadow-md shadow-blue-900/10 active:scale-[0.98] ${isLoading ? 'bg-[#083281]/80' : 'bg-[#083281]'}`}
            >
              <Text className="text-white font-extrabold text-base">
                {isLoading
                  ? 'Please wait...'
                  : (loginMode === 'otp' && wantsResetPassword
                      ? 'Reset Password & Log In'
                      : (loginMode === 'otp' ? 'Log In with OTP' : t('log_in'))
                    )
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
