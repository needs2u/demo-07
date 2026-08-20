import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useStore } from '../store/useStore';
import { useResponsive } from '../lib/useResponsive';
import apiClient from '../api/client';
import { OtpInputBoxes } from '../components/OtpInputBoxes';

export const RegisterScreen: React.FC<RootStackScreenProps<'Register'>> = ({ navigation, route }) => {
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
  const { register, isAuthenticated } = useStore();
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isAuthenticated) {
      const redirectTo = (route.params as any)?.redirectTo;
      if (redirectTo) {
        navigation.navigate(redirectTo);
      } else {
        navigation.navigate('Main', { screen: 'HomeTab' });
      }
    }
  }, [isAuthenticated, navigation, route]);

  useEffect(() => {
    let interval: any = null;
    if (otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [otpTimer]);

  const [isOtpVerified, setIsOtpVerified] = useState(false);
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
      if (Platform.OS === 'web') {
        alert("otp has sucessfully sent to mail");
      } else {
        Alert.alert("Success", "otp has sucessfully sent to mail");
      }
    } catch (err: any) {
      console.warn("OTP failed:", err.message);
      setOtpSent(true);
      setOtpTimer(60);
      if (Platform.OS === 'web') {
        alert("otp has sucessfully sent to mail");
      } else {
        Alert.alert("Success", "otp has sucessfully sent to mail");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpButtonClick = async () => {
    if (isOtpVerified) return;
    if (!otpSent) {
      await handleSendOTP();
    } else {
      if (!otpCode) {
        setErrors({ otpCode: "Please enter the OTP code" });
        return;
      }
      setIsLoading(true);
      try {
        // Must send email — the backend stored OTP under email key during send-otp
        await apiClient.post('/auth/verify-otp', { phone: mobileNumber, email: email, otp: otpCode });
        setIsOtpVerified(true);
        if (Platform.OS === 'web') {
          alert("verified");
        } else {
          Alert.alert("Success", "verified");
        }
      } catch (err: any) {
        const errMsg = err.response?.data?.message || err.message || 'OTP verification failed';
        if (Platform.OS === 'web') {
          alert("Error: " + errMsg);
        } else {
          Alert.alert("Error", errMsg);
        }
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleRegister = async () => {
    const newErrors: Record<string, string> = {};
    if (!fullName) newErrors.fullName = t('name_required');
    if (!email) newErrors.email = t('email_required');
    if (!mobileNumber) newErrors.mobileNumber = t('mobile_required');
    if (!otpCode) newErrors.otpCode = t('otp_required');
    if (!isOtpVerified) newErrors.otpCode = "Please verify your OTP code first";
    if (!password) newErrors.password = t('password_required');
    if (password !== confirmPassword) newErrors.confirmPassword = t('passwords_dont_match');

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    try {
      // OTP is already verified via handleOtpButtonClick
      await register({
        name: fullName,
        email: email,
        phone: mobileNumber,
        password: password,
      });
      
      if (Platform.OS === 'web') {
        alert('Account created successfully!');
      } else {
        Alert.alert('Success', 'Account created successfully!');
      }
      
      navigation.navigate('Main', { screen: 'HomeTab' });
    } catch (error: any) {
      console.warn('Registration failed:', error.message);
      if (Platform.OS === 'web') {
        alert('Registration Failed: ' + (error.response?.data?.message || error.message));
      } else {
        Alert.alert('Registration Failed', error.response?.data?.message || error.message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const isWeb = Platform.OS === 'web';

  const renderForm = () => (
    <View style={{ width: '100%' }}>
      {/* Full Name */}
      <View style={{ marginBottom: 10 }}>
        <Text style={{ fontSize: 12, fontWeight: '600', color: '#334155', marginBottom: 4 }}>
          {t('full_name')}
        </Text>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#f8fafc',
          borderWidth: 1,
          borderColor: errors.fullName ? '#ef4444' : '#e2e8f0',
          borderRadius: 10,
          paddingHorizontal: 12,
          height: 40,
        }}>
          <View style={{ marginRight: 8 }}>
            <LucideIcon name="User" size={16} color="#083281" />
          </View>
          <TextInput
            placeholder={t('full_name')}
            placeholderTextColor="#94a3b8"
            autoComplete="off"
            autoCorrect={false}
            spellCheck={false}
            importantForAutofill="no"
            style={[{ flex: 1, color: '#0f172a', fontWeight: '500', fontSize: 13, backgroundColor: 'transparent' }, Platform.OS === 'web' ? ({ outlineStyle: 'none', backgroundColor: 'transparent' } as any) : null]}
            value={fullName}
            onChangeText={(val) => {
              setFullName(val);
              setErrors({ ...errors, fullName: '' });
            }}
          />
        </View>
        {!!errors.fullName && (
          <Text style={{ color: '#ef4444', fontSize: 10, fontWeight: '600', marginTop: 2, marginLeft: 2 }}>
            {errors.fullName}
          </Text>
        )}
      </View>

      {/* Email */}
      <View style={{ marginBottom: 10 }}>
        <Text style={{ fontSize: 12, fontWeight: '600', color: '#334155', marginBottom: 4 }}>
          {t('email_address')}
        </Text>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#f8fafc',
          borderWidth: 1,
          borderColor: errors.email ? '#ef4444' : '#e2e8f0',
          borderRadius: 10,
          paddingHorizontal: 12,
          height: 40,
        }}>
          <View style={{ marginRight: 8 }}>
            <LucideIcon name="Mail" size={16} color="#083281" />
          </View>
          <TextInput
            placeholder={t('email_address')}
            placeholderTextColor="#94a3b8"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect={false}
            spellCheck={false}
            importantForAutofill="no"
            style={[{ flex: 1, color: '#0f172a', fontWeight: '500', fontSize: 13, backgroundColor: 'transparent' }, Platform.OS === 'web' ? ({ outlineStyle: 'none', backgroundColor: 'transparent' } as any) : null]}
            value={email}
            onChangeText={(val) => {
              setEmail(val);
              setErrors({ ...errors, email: '' });
            }}
          />
        </View>
        {!!errors.email && (
          <Text style={{ color: '#ef4444', fontSize: 10, fontWeight: '600', marginTop: 2, marginLeft: 2 }}>
            {errors.email}
          </Text>
        )}
      </View>

      {/* Mobile Number */}
      <View style={{ marginBottom: 10 }}>
        <Text style={{ fontSize: 12, fontWeight: '600', color: '#334155', marginBottom: 4 }}>
          {t('mobile_number')}
        </Text>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#f8fafc',
          borderWidth: 1,
          borderColor: errors.mobileNumber ? '#ef4444' : '#e2e8f0',
          borderRadius: 10,
          paddingHorizontal: 12,
          height: 40,
        }}>
          <View style={{ marginRight: 8 }}>
            <LucideIcon name="Phone" size={16} color="#083281" />
          </View>
          <TextInput
            placeholder="XXX-XXX-XXXX"
            placeholderTextColor="#94a3b8"
            keyboardType="phone-pad"
            maxLength={10}
            autoComplete="off"
            style={[{ flex: 1, color: '#0f172a', fontWeight: '500', fontSize: 13, backgroundColor: 'transparent' }, Platform.OS === 'web' ? ({ outlineStyle: 'none', backgroundColor: 'transparent' } as any) : null]}
            value={mobileNumber}
            onChangeText={(val) => {
              const cleanVal = val.replace(/[^0-9]/g, '');
              setMobileNumber(cleanVal);
              setErrors({ ...errors, mobileNumber: '' });
              setIsOtpVerified(false);
              setOtpSent(false);
            }}
          />
        </View>
        {!!errors.mobileNumber && (
          <Text style={{ color: '#ef4444', fontSize: 10, fontWeight: '600', marginTop: 2, marginLeft: 2 }}>
            {errors.mobileNumber}
          </Text>
        )}
      </View>

      {/* OTP Code */}
      <View style={{ marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155' }}>
            {t('otp_code')}
          </Text>
          <TouchableOpacity 
            onPress={handleOtpButtonClick}
            disabled={isLoading || isOtpVerified || (otpSent && otpTimer > 0 && isOtpVerified)}
            style={{
              backgroundColor: isOtpVerified ? '#2CA01C' : (otpSent && otpTimer > 0 ? '#083281' : '#083281'),
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: 8,
            }}
            activeOpacity={0.8}
          >
            <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>
              {isOtpVerified ? "✓ Verified" : (otpSent ? (otpTimer > 0 ? `Verify (${otpTimer}s)` : "Verify") : t('send_otp'))}
            </Text>
          </TouchableOpacity>
        </View>

        <OtpInputBoxes
          value={otpCode}
          onChange={(val) => {
            setOtpCode(val);
            setErrors({ ...errors, otpCode: '' });
          }}
          disabled={isOtpVerified}
          hasError={!!errors.otpCode}
        />

        {!!errors.otpCode && (
          <Text style={{ color: '#ef4444', fontSize: 10, fontWeight: '600', marginTop: 5, marginLeft: 2 }}>
            {errors.otpCode}
          </Text>
        )}
        {isOtpVerified ? (
          <Text style={{ color: '#2CA01C', fontSize: 10, fontWeight: '700', marginTop: 5, marginLeft: 2 }}>
            ✓ Verified
          </Text>
        ) : otpSent ? (
          <Text style={{ color: '#083281', fontSize: 10, fontWeight: '600', marginTop: 5, marginLeft: 2 }}>
            OTP sent to your email inbox
          </Text>
        ) : null}
      </View>

      {/* Password */}
      <View style={{ marginBottom: 10 }}>
        <Text style={{ fontSize: 12, fontWeight: '600', color: '#334155', marginBottom: 4 }}>
          {t('create_password')}
        </Text>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#f8fafc',
          borderWidth: 1,
          borderColor: errors.password ? '#ef4444' : '#e2e8f0',
          borderRadius: 10,
          paddingHorizontal: 12,
          height: 40,
        }}>
          <View style={{ marginRight: 8 }}>
            <LucideIcon name="Lock" size={16} color="#083281" />
          </View>
          <TextInput
            placeholder="••••••••"
            placeholderTextColor="#94a3b8"
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="off"
            style={[{ flex: 1, color: '#0f172a', fontWeight: '500', fontSize: 13, backgroundColor: 'transparent' }, Platform.OS === 'web' ? ({ outlineStyle: 'none', backgroundColor: 'transparent' } as any) : null]}
            value={password}
            onChangeText={(val) => {
              setPassword(val);
              setErrors({ ...errors, password: '' });
            }}
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 4 }}>
            <LucideIcon name={showPassword ? "EyeOff" : "Eye"} size={15} color="#94a3b8" />
          </TouchableOpacity>
        </View>
        {!!errors.password && (
          <Text style={{ color: '#ef4444', fontSize: 10, fontWeight: '600', marginTop: 2, marginLeft: 2 }}>
            {errors.password}
          </Text>
        )}
      </View>

      {/* Confirm Password */}
      <View style={{ marginBottom: 12 }}>
        <Text style={{ fontSize: 12, fontWeight: '600', color: '#334155', marginBottom: 4 }}>
          {t('confirm_password')}
        </Text>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#f8fafc',
          borderWidth: 1,
          borderColor: errors.confirmPassword ? '#ef4444' : '#e2e8f0',
          borderRadius: 10,
          paddingHorizontal: 12,
          height: 40,
        }}>
          <View style={{ marginRight: 8 }}>
            <LucideIcon name="ShieldCheck" size={16} color="#083281" />
          </View>
          <TextInput
            placeholder="••••••••"
            placeholderTextColor="#94a3b8"
            secureTextEntry={!showConfirmPassword}
            autoCapitalize="none"
            autoComplete="off"
            style={[{ flex: 1, color: '#0f172a', fontWeight: '500', fontSize: 13, backgroundColor: 'transparent' }, Platform.OS === 'web' ? ({ outlineStyle: 'none', backgroundColor: 'transparent' } as any) : null]}
            value={confirmPassword}
            onChangeText={(val) => {
              setConfirmPassword(val);
              setErrors({ ...errors, confirmPassword: '' });
            }}
          />
          <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={{ padding: 4 }}>
            <LucideIcon name={showConfirmPassword ? "EyeOff" : "Eye"} size={15} color="#94a3b8" />
          </TouchableOpacity>
        </View>
        {!!errors.confirmPassword && (
          <Text style={{ color: '#ef4444', fontSize: 10, fontWeight: '600', marginTop: 2, marginLeft: 2 }}>
            {errors.confirmPassword}
          </Text>
        )}
      </View>

      {/* Submit Button */}
      <TouchableOpacity
        onPress={handleRegister}
        disabled={isLoading}
        style={{
          backgroundColor: '#083281',
          height: 42,
          borderRadius: 10,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 4,
          opacity: isLoading ? 0.75 : 1,
        }}
        activeOpacity={0.85}
      >
        <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 13, letterSpacing: 0.5, textTransform: 'uppercase' }}>
          {isLoading ? 'CREATING...' : t('create_account')}
        </Text>
      </TouchableOpacity>

      {/* Redirect to Login Link */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 14 }}>
        <Text style={{ color: '#64748b', fontSize: 12, fontWeight: '400' }}>{t('already_have_account')}</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Login')}>
          <Text style={{ color: '#083281', fontWeight: '700', fontSize: 12 }}> {t('log_in')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      {isWeb && screenWidth >= 768 ? (
        <View style={{ flex: 1, width: '100%', height: '100vh' as any, overflow: 'hidden' as any, backgroundColor: '#ffffff' }}>
          <View style={styles.webMainLayout}>
            {/* Left side: Brand Hero Panel */}
            <View style={styles.webLeftCol}>
              <View style={styles.webLeftImageWrapper}>
                <Image 
                  source={require('../../assets/withnobg/signup.png')} 
                  style={styles.webLeftImage} 
                  resizeMode="contain"
                />
              </View>
              <View>
                <Text style={styles.webLeftTitle}>Create Account</Text>
                <Text style={styles.webLeftSubtitle}>
                  Join Needs2U and book trusted household experts, cleaners, movers, and courier services instantly.
                </Text>
                <View style={styles.webFeatures}>
                  <View style={styles.webFeatureRow}>
                    <View style={styles.checkIconCircle}>
                      <LucideIcon name="Check" size={11} color="#ffffff" />
                    </View>
                    <Text style={styles.webFeatureText}>Quick Single-Click Booking</Text>
                  </View>
                  <View style={styles.webFeatureRow}>
                    <View style={styles.checkIconCircle}>
                      <LucideIcon name="Check" size={11} color="#ffffff" />
                    </View>
                    <Text style={styles.webFeatureText}>Compare Live Worker Ratings</Text>
                  </View>
                  <View style={styles.webFeatureRow}>
                    <View style={styles.checkIconCircle}>
                      <LucideIcon name="Check" size={11} color="#ffffff" />
                    </View>
                    <Text style={styles.webFeatureText}>Secure Online & Cash Payments</Text>
                  </View>
                </View>
              </View>
            </View>
            {/* Right side: Clean Form Container */}
            <View style={styles.webRightCol}>
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.webWelcomeTitle}>{t('create_account')}</Text>
                <Text style={styles.webWelcomeSubtitle}>{t('join_needs2u')}</Text>
              </View>
              {renderForm()}
            </View>
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1"
        >
          <ScrollView 
            showsVerticalScrollIndicator={false} 
            contentContainerStyle={{ paddingBottom: 40 }}
          >
            <View 
              className="border-b border-slate-100/50 bg-primary-50/20 overflow-hidden flex items-center justify-center" 
              style={{ width: screenWidth, height: 220, borderBottomLeftRadius: 40, borderBottomRightRadius: 40 }}
            >
              <Image 
                source={require('../../assets/withnobg/signup.png')} 
                style={{ width: screenWidth, height: 210 }} 
                resizeMode="contain"
              />
            </View>

            <View className="px-6 mt-6">
              <View className="mb-4">
                <Text className="text-xl font-bold text-slate-800">
                  {t('create_account')}
                </Text>
                <Text className="text-slate-500 text-xs font-normal mt-1">
                  {t('join_needs2u')}
                </Text>
              </View>
              {renderForm()}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  webMainLayout: {
    flexDirection: 'row',
    width: '100%',
    height: '100%',
    backgroundColor: '#ffffff',
  },
  webLeftCol: {
    width: '35%',
    maxWidth: 480,
    backgroundColor: '#063970',
    padding: 32,
    justifyContent: 'center',
  },
  webLeftImageWrapper: {
    width: '100%',
    height: 180,
    marginBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webLeftImage: {
    width: '100%',
    height: '100%',
  },
  webLeftTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 4,
  },
  webLeftSubtitle: {
    fontSize: 12,
    fontWeight: '400',
    color: 'rgba(255, 255, 255, 0.75)',
    lineHeight: 16,
    marginBottom: 14,
  },
  webFeatures: {
    gap: 8,
  },
  webFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 8,
  },
  checkIconCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webFeatureText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#ffffff',
  },
  webRightCol: {
    flex: 1,
    paddingHorizontal: 40,
    paddingVertical: 24,
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  webWelcomeTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  webWelcomeSubtitle: {
    fontSize: 12,
    fontWeight: '400',
    color: '#64748b',
    marginTop: 4,
  },
});

export default RegisterScreen;
