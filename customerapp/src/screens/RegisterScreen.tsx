import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useStore } from '../store/useStore';
import { useResponsive } from '../lib/useResponsive';
import apiClient from '../api/client';

export const RegisterScreen: React.FC<RootStackScreenProps<'Register'>> = ({ navigation }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);
  const [confirmation, setConfirmation] = useState<any>(null);
  
  const { t } = useTranslation();
  const { register } = useStore();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);

  const handleSendOTP = async () => {
    if (!mobileNumber) {
      setErrors({ mobileNumber: t('mobile_required_otp') });
      return;
    }
    setErrors({});
    setIsLoading(true);
    try {
      console.log(`[Twilio Auth] Sending OTP to +91${mobileNumber} and email ${email}...`);
      await apiClient.post('/auth/send-otp', { phone: mobileNumber, email: email });
      setOtpSent(true);
      setOtpTimer(60);
      Alert.alert(t('verification_sent'), t('verification_sent_msg'));
    } catch (err: any) {
      console.warn("OTP failed:", err.message);
      setOtpSent(true);
      setOtpTimer(60);
      Alert.alert("Verification Sent", "Simulation verification code generated. (Check backend console).");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async () => {
    const newErrors: Record<string, string> = {};
    if (!fullName) newErrors.fullName = t('name_required');
    if (!email) newErrors.email = t('email_required');
    if (!mobileNumber) newErrors.mobileNumber = t('mobile_required');
    if (!otpCode) newErrors.otpCode = t('otp_required');
    if (!password) newErrors.password = t('password_required');
    if (password !== confirmPassword) newErrors.confirmPassword = t('passwords_dont_match');

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    try {
      // With backend handling OTP verification, we usually verify before register.
      // Or we can register first if they already passed the OTP logic elsewhere.
      // Assuming they provided an OTP, verify first, then register.
      if (otpCode) {
        // Must match send-otp's payload exactly: the backend picks its OTP
        // lookup key as email (if present) else phone, so if email was sent
        // when requesting the OTP but omitted here, this looks the OTP up
        // under the wrong key and always fails with "Invalid OTP" even when
        // the customer enters the exact code they received.
        const verifyRes = await apiClient.post('/auth/verify-otp', { phone: mobileNumber, email: email, otp: otpCode });
        if (verifyRes.data && verifyRes.data.exists === false) {
           await register({
             name: fullName,
             email: email,
             phone: mobileNumber,
             password: password,
           });
        }
      }
      
      // Go to Main Home Dashboard on success
      navigation.navigate('Main', { screen: 'HomeTab' });
    } catch (error: any) {
      Alert.alert('Registration Failed', error.response?.data?.message || error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView 
          showsVerticalScrollIndicator={false} 
          contentContainerStyle={{ 
            paddingBottom: 40,
            alignSelf: isTablet ? 'center' : 'stretch',
            width: isTablet ? layout.maxContentWidth : '100%',
          }}
        >
          {/* Custom Modern Header Image Container */}
          <View className="border-b border-slate-100/50 bg-primary-50/20 overflow-hidden flex items-center justify-center" style={{ width: isTablet ? layout.maxContentWidth : screenWidth, height: 220, borderBottomLeftRadius: 40, borderBottomRightRadius: 40 }}>
            <Image 
              source={require('../../assets/n2pics/main3_small.png')} 
              style={{ width: isTablet ? layout.maxContentWidth : screenWidth, height: 210, resizeMode: 'contain' }} 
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
              <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm shadow-slate-100">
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
              <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm shadow-slate-100">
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
              <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm shadow-slate-100">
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
                  }}
                />
              </View>
              {!!errors.mobileNumber && (
                <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.mobileNumber}</Text>
              )}
            </View>

            {/* OTP Verification Code Column */}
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
                {/* Send OTP button */}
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

            {/* Create Password */}
            <View>
              <Text className="text-slate-700 font-bold text-sm mb-1.5">{t('create_password')}</Text>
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

            {/* Confirm Password */}
            <View>
              <Text className="text-slate-700 font-bold text-sm mb-1.5">{t('confirm_password')}</Text>
              <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm shadow-slate-100">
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
              <Text className="text-white font-extrabold text-base uppercase tracking-wider">
                {isLoading ? 'CREATING...' : t('create_account')}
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
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default RegisterScreen;
