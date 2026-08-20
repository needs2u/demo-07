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

export const LoginScreen: React.FC<RootStackScreenProps<'Login'>> = ({ navigation, route }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const [emailAddress, setEmailAddress] = useState('');
  const [loginMode, setLoginMode] = useState<'password' | 'otp'>('password');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);
  const [confirmation, setConfirmation] = useState<any>(null);

  const { t } = useTranslation();
  const { login, isAuthenticated } = useStore();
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

  const [isLoading, setIsLoading] = useState(false);

  const handleSendOTP = async () => {
    if (!emailAddress) {
      setErrors({ emailAddress: t('mobile_required_otp') || 'Email is required' });
      return;
    }
    setErrors({});
    setIsLoading(true);
    try {
      console.log(`[Auth] Sending OTP to ${emailAddress}...`);
      await apiClient.post('/auth/send-otp', { email: emailAddress });
      setOtpSent(true);
      setOtpTimer(60);
      if (Platform.OS === 'web') {
        alert(t('verification_sent_msg') || 'Verification code sent to your email.');
      } else {
        Alert.alert(t('verification_sent'), t('verification_sent_msg'));
      }
    } catch (err: any) {
      console.warn("OTP send failed:", err.message);
      const errMsg = err.response?.data?.message || err.message || 'Failed to send OTP';
      if (Platform.OS === 'web') {
        alert("Error Sending OTP: " + errMsg);
      } else {
        Alert.alert("Error Sending OTP", errMsg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async () => {
    const newErrors: Record<string, string> = {};
    if (!emailAddress) newErrors.emailAddress = t('mobile_required') || 'Email is required';
    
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
        if (Platform.OS === 'web') {
          alert("Account Not Found. Please register your account first.");
        } else {
          Alert.alert("Account Not Found", "Please register your account first.");
        }
        navigation.navigate('Register');
        return;
      }

      const redirectTo = (route.params as any)?.redirectTo;
      if (redirectTo) {
        navigation.navigate(redirectTo);
      } else {
        navigation.navigate('Main', { screen: 'HomeTab' });
      }
    } catch (error: any) {
      console.warn('Login failed:', error.message);
      if (Platform.OS === 'web') {
        alert('Login Failed: ' + (error.response?.data?.message || error.message));
      } else {
        Alert.alert('Login Failed', error.response?.data?.message || error.message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    try {
      console.log('[Google Auth] Simulating Google Sign-in...');
      const testEmail = emailAddress || 'test@example.com';
      const res: any = await login({ email: testEmail, password: 'password' });
      
      if (res && res.exists === false) {
        Alert.alert("Account Not Found", "Please register your account first.");
        navigation.navigate('Register');
        return;
      }
      
      const redirectTo = (route.params as any)?.redirectTo;
      if (redirectTo) {
        navigation.navigate(redirectTo);
      } else {
        navigation.navigate('Main', { screen: 'HomeTab' });
      }
    } catch (error: any) {
      Alert.alert('Google Sign-In Failed', error.message || 'Error authenticating');
    } finally {
      setIsLoading(false);
    }
  };

  const isWeb = Platform.OS === 'web';

  const renderForm = () => (
    <View style={{ width: '100%' }}>
      {/* Top Segmented Tab Controller for Login Mode */}
      <View style={{ 
        flexDirection: 'row', 
        backgroundColor: '#f1f5f9', 
        padding: 3, 
        borderRadius: 10, 
        marginBottom: 18,
        borderWidth: 1,
        borderColor: '#e2e8f0'
      }}>
        <TouchableOpacity
          onPress={() => {
            setLoginMode('password');
            setErrors({});
          }}
          style={{
            flex: 1,
            paddingVertical: 8,
            borderRadius: 8,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: loginMode === 'password' ? '#ffffff' : 'transparent',
            shadowColor: loginMode === 'password' ? 'rgba(0,0,0,0.04)' : 'transparent',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.08,
            shadowRadius: 2,
            elevation: loginMode === 'password' ? 1 : 0,
          }}
          activeOpacity={0.8}
        >
          <Text style={{
            color: loginMode === 'password' ? '#083281' : '#64748b',
            fontWeight: loginMode === 'password' ? '700' : '500',
            fontSize: 12
          }}>
            {t('use_password')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setLoginMode('otp');
            setErrors({});
          }}
          style={{
            flex: 1,
            paddingVertical: 8,
            borderRadius: 8,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: loginMode === 'otp' ? '#ffffff' : 'transparent',
            shadowColor: loginMode === 'otp' ? 'rgba(0,0,0,0.04)' : 'transparent',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.08,
            shadowRadius: 2,
            elevation: loginMode === 'otp' ? 1 : 0,
          }}
          activeOpacity={0.8}
        >
          <Text style={{
            color: loginMode === 'otp' ? '#083281' : '#64748b',
            fontWeight: loginMode === 'otp' ? '700' : '500',
            fontSize: 12
          }}>
            {t('use_otp_code')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Email Address Field */}
      <View style={{ marginBottom: 14 }}>
        <Text style={{ fontSize: 12, fontWeight: '600', color: '#334155', marginBottom: 4 }}>
          {t('email_address') || 'Email Address'}
        </Text>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#f8fafc',
          borderWidth: 1,
          borderColor: errors.emailAddress ? '#ef4444' : '#e2e8f0',
          borderRadius: 10,
          paddingHorizontal: 12,
          height: 44,
        }}>
          <View style={{ marginRight: 8 }}>
            <LucideIcon name="Mail" size={16} color="#083281" />
          </View>
          <TextInput
            placeholder="name@example.com"
            placeholderTextColor="#94a3b8"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect={false}
            spellCheck={false}
            importantForAutofill="no"
            style={[{ flex: 1, color: '#0f172a', fontWeight: '500', fontSize: 13, backgroundColor: 'transparent' }, Platform.OS === 'web' ? ({ outlineStyle: 'none', backgroundColor: 'transparent' } as any) : null]}
            value={emailAddress}
            onChangeText={(val) => {
              setEmailAddress(val);
              setErrors({ ...errors, emailAddress: '' });
            }}
          />
        </View>
        {!!errors.emailAddress && (
          <Text style={{ color: '#ef4444', fontSize: 11, fontWeight: '600', marginTop: 3, marginLeft: 2 }}>
            {errors.emailAddress}
          </Text>
        )}
      </View>

      {/* Password Field */}
      {loginMode === 'password' && (
        <View style={{ marginBottom: 16 }}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: '#334155', marginBottom: 4 }}>
            {t('password')}
          </Text>
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: '#f8fafc',
            borderWidth: 1,
            borderColor: errors.password ? '#ef4444' : '#e2e8f0',
            borderRadius: 10,
            paddingHorizontal: 12,
            height: 44,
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
            <Text style={{ color: '#ef4444', fontSize: 11, fontWeight: '600', marginTop: 3, marginLeft: 2 }}>
              {errors.password}
            </Text>
          )}
        </View>
      )}

      {/* OTP Code Field */}
      {loginMode === 'otp' && (
        <View style={{ marginBottom: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155' }}>
              {t('otp_code')}
            </Text>
            <TouchableOpacity 
              onPress={handleSendOTP}
              disabled={isLoading || (otpSent && otpTimer > 0)}
              style={{
                backgroundColor: otpSent && otpTimer > 0 ? '#94a3b8' : '#083281',
                paddingHorizontal: 12,
                paddingVertical: 5,
                borderRadius: 8,
              }}
              activeOpacity={0.8}
            >
              <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>
                {otpSent && otpTimer > 0 ? `Resend (${otpTimer}s)` : (otpSent ? t('resend') : t('send_otp'))}
              </Text>
            </TouchableOpacity>
          </View>

          <OtpInputBoxes
            value={otpCode}
            onChange={(val) => {
              setOtpCode(val);
              setErrors({ ...errors, otpCode: '' });
            }}
            hasError={!!errors.otpCode}
          />

          {!!errors.otpCode && (
            <Text style={{ color: '#ef4444', fontSize: 11, fontWeight: '600', marginTop: 6, marginLeft: 2 }}>
              {errors.otpCode}
            </Text>
          )}
          {otpSent && (
            <Text style={{ color: '#2CA01C', fontSize: 11, fontWeight: '600', marginTop: 6, marginLeft: 2 }}>
              {t('otp_sent_success')}
            </Text>
          )}
        </View>
      )}

      {/* Primary Action Button */}
      <TouchableOpacity
        onPress={handleLogin}
        disabled={isLoading}
        style={{
          backgroundColor: '#083281',
          height: 44,
          borderRadius: 10,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 4,
          opacity: isLoading ? 0.75 : 1,
        }}
        activeOpacity={0.85}
      >
        <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 13, letterSpacing: 0.5, textTransform: 'uppercase' }}>
          {isLoading ? 'LOGGING IN...' : t('log_in')}
        </Text>
      </TouchableOpacity>

      {/* Footer Register Link */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 18 }}>
        <Text style={{ color: '#64748b', fontSize: 12, fontWeight: '400' }}>{t('dont_have_account')}</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Register')}>
          <Text style={{ color: '#083281', fontWeight: '700', fontSize: 12 }}> {t('create_account')}</Text>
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
                  source={require('../../assets/withnobg/login.png')} 
                  style={styles.webLeftImage} 
                  resizeMode="contain"
                />
              </View>
              <View>
                <Text style={styles.webLeftTitle}>Needs2U Home Services</Text>
                <Text style={styles.webLeftSubtitle}>
                  Verified experts, transparent pricing, and instant booking delivered directly to your doorstep.
                </Text>
                <View style={styles.webFeatures}>
                  <View style={styles.webFeatureRow}>
                    <View style={styles.checkIconCircle}>
                      <LucideIcon name="Check" size={11} color="#ffffff" />
                    </View>
                    <Text style={styles.webFeatureText}>100% Verified Professionals</Text>
                  </View>
                  <View style={styles.webFeatureRow}>
                    <View style={styles.checkIconCircle}>
                      <LucideIcon name="Check" size={11} color="#ffffff" />
                    </View>
                    <Text style={styles.webFeatureText}>No Hidden Charges</Text>
                  </View>
                  <View style={styles.webFeatureRow}>
                    <View style={styles.checkIconCircle}>
                      <LucideIcon name="Check" size={11} color="#ffffff" />
                    </View>
                    <Text style={styles.webFeatureText}>Safe & Secure Digital Payments</Text>
                  </View>
                </View>
              </View>
            </View>
            {/* Right side: Clean Form Container */}
            <View style={styles.webRightCol}>
              <View style={{ marginBottom: 20 }}>
                <Text style={styles.webWelcomeTitle}>{t('welcome_back')}</Text>
                <Text style={styles.webWelcomeSubtitle}>{t('sign_in_desc')}</Text>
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
                source={require('../../assets/withnobg/login.png')} 
                style={{ width: screenWidth, height: 210 }} 
                resizeMode="contain"
              />
            </View>

            <View className="px-6 mt-6">
              <View className="mb-4">
                <Text className="text-xl font-bold text-slate-800">
                  {t('welcome_back')}
                </Text>
                <Text className="text-slate-500 text-xs font-normal mt-1">
                  {t('sign_in_desc')}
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
    paddingVertical: 8,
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
    paddingVertical: 32,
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

export default LoginScreen;
