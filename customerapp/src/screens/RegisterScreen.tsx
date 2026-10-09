import React, { useState } from 'react';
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
import apiClient from '../api/client';
import { OtpBoxInput } from '../components/OtpBoxInput';
import { GoogleIcon } from '../components/GoogleIcon';
import { PasswordStrength } from '../components/PasswordStrength';
import { signInWithGoogle } from '../lib/googleAuth';
import { googleLogin } from '../api/client';

export const RegisterScreen: React.FC<RootStackScreenProps<'Register'>> = ({ navigation }) => {
  const { width: screenWidth, layout, isTablet } = useResponsive();
  const insets = useSafeAreaInsets();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [, setOtpTimer] = useState(0);
  const [] = useState<any>(null);
  const [otpVerified, setOtpVerified] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpUserExists, setOtpUserExists] = useState(false);
  const [existingSession, setExistingSession] = useState<{ token: string; user: any } | null>(null);

  const { t } = useTranslation();
  const { register, hydrateSession } = useStore(
    useShallow((state) => ({ register: state.register, hydrateSession: state.hydrateSession }))
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);

  // The code is emailed (email is the only delivery channel the server has),
  // and the server looks it up again under the lower-cased address — so the
  // same cleaned-up address is used for sending, verifying and registering.
  const cleanEmail = email.trim().toLowerCase();
  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);

  const handleSendOTP = async () => {
    // The code goes to the email address, so that is what has to be present
    // and valid here. Only the mobile number used to be checked, so tapping
    // Send OTP with no email failed with a confusing server error.
    if (!isValidEmail) {
      setErrors({ email: 'Enter a valid email address — the verification code is sent there.' });
      return;
    }
    if (mobileNumber.length !== 10) {
      setErrors({ mobileNumber: 'Enter a valid 10-digit mobile number' });
      return;
    }
    setErrors({});
    setIsLoading(true);
    try {
      await apiClient.post('/auth/send-otp', { phone: mobileNumber, email: cleanEmail });
      setOtpSent(true);
      setOtpTimer(60);
      Alert.alert(t('verification_sent'), t('verification_sent_msg'));
    } catch (err: any) {
      // Was unconditionally treated as success — setOtpSent(true) plus a
      // fake "Verification Sent... Simulation verification code generated"
      // alert regardless of what actually happened, leftover dev/simulation
      // messaging left in the real error path. A real failure (network
      // error, backend 500, email-delivery failure) left the user staring
      // at an OTP entry step that could never succeed, since no code was
      // ever actually generated. otpSent stays false here so they can
      // immediately retry instead of waiting out a 60s timer for nothing.
      console.warn("OTP send failed:", err.message);
      Alert.alert(
        'Could Not Send Code',
        err.response?.data?.message || 'Failed to send the verification code. Please check your connection and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otpCode || otpCode.length < 6) {
      setErrors({ ...errors, otpCode: t('otp_required') });
      return;
    }
    setIsVerifyingOtp(true);
    try {
      // Must match send-otp's payload exactly: the backend picks its OTP
      // lookup key as email (if present) else phone, so if email was sent
      // when requesting the OTP but omitted here, this looks the OTP up
      // under the wrong key and always fails with "Invalid OTP" even when
      // the customer enters the exact code they received.
      const verifyRes = await apiClient.post('/auth/verify-otp', { phone: mobileNumber, email: cleanEmail, otp: otpCode });
      setOtpVerified(true);
      const exists = !!verifyRes.data?.exists;
      setOtpUserExists(exists);
      // When the account already exists, this same response already
      // carries a valid token/user (OTP already proved identity) — save it
      // so Continue can actually log the user in instead of silently
      // skipping straight to Home with no session at all.
      setExistingSession(exists && verifyRes.data?.token ? { token: verifyRes.data.token, user: verifyRes.data.user } : null);
      setErrors({ ...errors, otpCode: '' });
    } catch (err: any) {
      setOtpVerified(false);
      setErrors({ ...errors, otpCode: err.response?.data?.message || 'Invalid OTP' });
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // "Sign in with Google" on the sign-up page. Someone who already has an
  // account is signed straight in. For a new email there is no account yet
  // (accounts are not created from Google alone), so the name and email from
  // Google are filled into the form for them to finish.
  const [googleLoading, setGoogleLoading] = useState(false);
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
      Alert.alert('Almost there', 'We filled in your name and email from Google. Add your mobile number, verify it and choose a password to finish.');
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
    if (!fullName) newErrors.fullName = t('name_required');
    if (!email) newErrors.email = t('email_required');
    else if (!isValidEmail) newErrors.email = 'Enter a valid email address';
    if (!mobileNumber) newErrors.mobileNumber = t('mobile_required');
    else if (mobileNumber.length !== 10) newErrors.mobileNumber = 'Enter a valid 10-digit mobile number';
    if (!otpCode) newErrors.otpCode = t('otp_required');
    else if (!otpVerified) newErrors.otpCode = 'Please verify your OTP before continuing.';
    if (!password) newErrors.password = t('password_required');
    // Same minimum the reset-password screen already asks for.
    else if (password.length < 6) newErrors.password = 'Password must be at least 6 characters';
    if (password !== confirmPassword) newErrors.confirmPassword = t('passwords_dont_match');

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    try {
      // OTP was already confirmed by the explicit Verify step above — no
      // need to re-verify here, just act on what that step already told us.
      if (!otpUserExists) {
        await register({
          name: fullName.trim(),
          email: cleanEmail,
          phone: mobileNumber,
          password: password,
        });
      } else if (existingSession) {
        // Account already exists — verify-otp's own response already
        // proved identity and included a real session, so use that instead
        // of silently landing on Home with no session at all (the bug this
        // branch used to have).
        await hydrateSession(existingSession.token, existingSession.user);
      } else {
        // exists === true but somehow no session came back — don't fake a
        // logged-in state, send them to Login instead.
        Alert.alert('Account Already Exists', 'Please log in with this email instead.');
        navigation.replace('Login');
        return;
      }

      // Go to Main Home Dashboard on success — reset (not navigate) so
      // Register/Login/Splash are removed from the stack, otherwise a
      // swipe-back gesture pops back to the registration screen.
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
          // Was a flat 40 — not enough clearance above the system gesture
          // bar on devices with a taller one (same fix as LoginScreen).
          // Math.max floor: insets.bottom itself is unreliable on some
          // Android devices (reports 0 despite a real gesture-nav area).
          paddingBottom: 40 + Math.max(insets.bottom, 20),
          alignSelf: isTablet ? 'center' : 'stretch',
          width: isTablet ? layout.maxContentWidth : '100%',
        }}
        enableOnAndroid
        keyboardShouldPersistTaps="handled"
        extraScrollHeight={20}
      >
          {/* Custom Modern Header Image Container */}
          <View className="border-b border-slate-100/50 bg-primary-50/20 overflow-hidden flex items-center justify-center" style={{ width: isTablet ? layout.maxContentWidth : screenWidth, height: 220, borderBottomLeftRadius: 40, borderBottomRightRadius: 40 }}>
            <Image
              source={require('../../assets/2.jpeg')}
              style={{ width: isTablet ? layout.maxContentWidth : screenWidth, height: 210 }}
              contentFit="contain"
            />
          </View>

          {/* Form Fields Container */}
          <View className="px-6 mt-6 space-y-4">
            
            {/* Header text overlays */}
            <View className="mb-2">
              <Text className="text-2xl font-extrabold text-slate-800">
                {t('create_account')}
              </Text>
              <Text className="text-slate-400 text-xs font-semibold mt-1">
                {t('join_needs2u')}
              </Text>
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
                  onChangeText={(val) => {
                    setFullName(val);
                    setErrors({ ...errors, fullName: '' });
                  }}
                />
              </View>
              {!!errors.fullName && (
                <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.fullName}</Text>
              )}
            </View>

            {/* Email */}
            <View>
              <Text className="text-slate-700 font-bold text-sm mb-1.5">{t('email_address')}</Text>
              <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-sm shadow-slate-100">
                <LucideIcon name="Mail" size={18} color="#083281" className="mr-3" />
                <TextInput
                  placeholder={t('email_address')}
                  placeholderTextColor="#94a3b8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-3.5"
                  value={email}
                  onChangeText={(val) => {
                    setEmail(val);
                    setErrors({ ...errors, email: '' });
                    // Email is the OTP lookup identifier when present —
                    // a verified OTP was verified for the previous email.
                    if (otpVerified || otpSent) {
                      setOtpVerified(false);
                      setOtpSent(false);
                      setOtpCode('');
                    }
                  }}
                />
              </View>
              {!!errors.email && (
                <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.email}</Text>
              )}
            </View>

            {/* Mobile Number */}
            <View>
              <Text className="text-slate-700 font-bold text-sm mb-1.5">{t('mobile_number')}</Text>
              <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-sm shadow-slate-100">
                <LucideIcon name="Phone" size={18} color="#083281" className="mr-3" />
                <TextInput
                  placeholder="XXX-XXX-XXXX"
                  placeholderTextColor="#94a3b8"
                  keyboardType="phone-pad"
                  maxLength={10}
                  className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-3.5"
                  value={mobileNumber}
                  onChangeText={(val) => {
                    const cleanVal = val.replace(/[^0-9]/g, '');
                    setMobileNumber(cleanVal);
                    setErrors({ ...errors, mobileNumber: '' });
                    // A verified OTP was verified for the previous number —
                    // editing the number afterward invalidates it.
                    if (otpVerified || otpSent) {
                      setOtpVerified(false);
                      setOtpSent(false);
                      setOtpCode('');
                    }
                  }}
                />
              </View>
              {!!errors.mobileNumber && (
                <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.mobileNumber}</Text>
              )}
            </View>

            {/* OTP Verification Code Column */}
            <View>
              <View className="flex-row items-center justify-between mb-1.5">
                <Text className="text-slate-700 font-bold text-sm">{t('otp_code')}</Text>
                <TouchableOpacity onPress={handleSendOTP} disabled={otpVerified}>
                  <Text className={`text-xs font-extrabold ${otpVerified ? 'text-slate-400' : 'text-[#083281]'}`}>
                    {otpSent ? t('resend') : t('send_otp')}
                  </Text>
                </TouchableOpacity>
              </View>
              {/* Was a single row cramming an icon, the OTP boxes, and the
                  Send/Resend button into one shared bordered/background
                  pill. Boxes now stand on their own at full size/width, with
                  Send/Resend moved to the label row above instead. */}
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
                    {t('otp_sent_success')}
                  </Text>
                </View>
              )}
              {/* Verify OTP button — verification only happens when the user
                  explicitly taps this, not implicitly at final form submit. */}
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
                  <Text className="text-emerald-600 text-xxs font-bold">✓ OTP Verified</Text>
                </View>
              )}
            </View>

            {/* Create Password */}
            <View>
              <Text className="text-slate-700 font-bold text-sm mb-1.5">{t('create_password')}</Text>
              <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-sm shadow-slate-100">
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
              <PasswordStrength password={password} />
              {!!errors.password && (
                <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.password}</Text>
              )}
            </View>

            {/* Confirm Password */}
            <View>
              <Text className="text-slate-700 font-bold text-sm mb-1.5">{t('confirm_password')}</Text>
              <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-sm shadow-slate-100">
                <LucideIcon name="ShieldCheck" size={18} color="#083281" className="mr-3" />
                <TextInput
                  placeholder="••••••••"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                  className="flex-1 text-slate-700 font-semibold text-sm p-0 ml-3.5"
                  value={confirmPassword}
                  onChangeText={(val) => {
                    setConfirmPassword(val);
                    setErrors({ ...errors, confirmPassword: '' });
                  }}
                />
                <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} className="p-1">
                  <LucideIcon name={showConfirmPassword ? "EyeOff" : "Eye"} size={16} color="#94a3b8" />
                </TouchableOpacity>
              </View>
              {!!errors.confirmPassword && (
                <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.confirmPassword}</Text>
              )}
            </View>

            {/* Submit Button */}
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

            {/* Redirect to Login Link */}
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
