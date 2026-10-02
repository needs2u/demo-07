import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { StatusBar } from 'expo-status-bar';
import { LucideIcon } from '../components/LucideIcon';
import { useNavigation } from '@react-navigation/native';
import apiClient, { resolveImageUrl } from '../api/client';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useResponsive } from '../lib/useResponsive';
import { Image } from 'expo-image';

export default function ChangePasswordScreen() {
  const navigation = useNavigation<any>();
  const { isTablet, layout } = useResponsive();
  const { user } = useStore(
    useShallow((state) => ({ user: state.user }))
  );

  // States
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [maskedDestination, setMaskedDestination] = useState('');
  const [countdown, setCountdown] = useState(0);

  const otpInputRef = useRef<TextInput>(null);

  // Countdown timer for resending OTP
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  // Mask helper for display
  const getMaskedIdentifier = () => {
    if (user?.email) {
      const parts = user.email.split('@');
      if (parts.length === 2) {
        const name = parts[0];
        const maskedName = name.length > 2
          ? name[0] + '*'.repeat(Math.max(1, name.length - 2)) + name.slice(-1)
          : name + '***';
        return `${maskedName}@${parts[1]}`;
      }
      return user.email;
    }
    if (user?.phone) {
      const clean = user.phone.replace(/\D/g, '');
      if (clean.length >= 10) {
        return `+91 ${clean.slice(0, 2)}****${clean.slice(-4)}`;
      }
      return user.phone;
    }
    return 'registered email/phone';
  };

  const handleSendOtp = async () => {
    if (isSendingOtp) return;
    setIsSendingOtp(true);
    try {
      // 1. Try authenticated send-change-password-otp
      const res = await apiClient.post('/auth/send-change-password-otp');
      const target = res.data?.target || getMaskedIdentifier();
      setMaskedDestination(target);
      setOtpSent(true);
      setCountdown(60);
      Alert.alert('Code Sent', `A 6-digit verification code was sent to ${target}. Please check your inbox (and spam folder).`);
      setTimeout(() => otpInputRef.current?.focus(), 300);
    } catch (err: any) {
      // Fallback to /auth/send-otp if needed
      try {
        const identifier = user?.email || user?.phone;
        if (!identifier) {
          throw new Error('No registered email or phone found on this account.');
        }
        await apiClient.post('/auth/send-otp', {
          email: user?.email || undefined,
          phone: user?.phone || undefined,
        });
        const target = getMaskedIdentifier();
        setMaskedDestination(target);
        setOtpSent(true);
        setCountdown(60);
        Alert.alert('Code Sent', `A 6-digit verification code was sent to ${target}.`);
        setTimeout(() => otpInputRef.current?.focus(), 300);
      } catch (fallbackErr: any) {
        console.error('Failed to send OTP:', fallbackErr);
        const msg = fallbackErr.response?.data?.message || err.response?.data?.message || 'Failed to send verification code. Please try again.';
        Alert.alert('Unable to Send Code', msg);
      }
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleUpdatePassword = async () => {
    const cleanOtp = otpCode.trim();
    if (!cleanOtp || cleanOtp.length < 6) {
      Alert.alert('Invalid Code', 'Please enter the complete 6-digit verification code.');
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      Alert.alert('Password Too Short', 'Your new password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Passwords Mismatch', 'The new password and confirmation password do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Primary: Authenticated /auth/change-password
      await apiClient.post('/auth/change-password', {
        otp: cleanOtp,
        newPassword: newPassword,
      });

      Alert.alert(
        'Password Updated! 🎉',
        'Your password has been changed successfully. You can now use your new password for future logins.',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (err: any) {
      // 2. Fallback to /auth/reset-password if session token had an issue
      try {
        const identifier = user?.email || user?.phone;
        await apiClient.post('/auth/reset-password', {
          email: user?.email || identifier,
          phone: user?.phone || undefined,
          otp: cleanOtp,
          newPassword: newPassword,
        });

        Alert.alert(
          'Password Updated! 🎉',
          'Your password has been changed successfully.',
          [
            {
              text: 'OK',
              onPress: () => navigation.goBack(),
            },
          ]
        );
      } catch (fallbackErr: any) {
        console.error('Change password failed:', fallbackErr);
        const errorMsg =
          fallbackErr.response?.data?.message ||
          err.response?.data?.message ||
          'Failed to update password. Please check your verification code.';
        Alert.alert('Update Failed', errorMsg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid =
    otpCode.trim().length === 6 &&
    newPassword.length >= 6 &&
    newPassword === confirmPassword;

  const passwordsMatch = newPassword.length > 0 && confirmPassword.length > 0 && newPassword === confirmPassword;
  const passwordsMismatch = newPassword.length > 0 && confirmPassword.length > 0 && newPassword !== confirmPassword;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="dark" />

      {/* Header */}
      <View
        style={[
          styles.header,
          isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined,
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <LucideIcon name="ArrowLeft" size={20} color="#0f172a" />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Change Password</Text>
          <Text style={styles.headerSubtitle}>OTP verified security</Text>
        </View>
      </View>

      <KeyboardAwareScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined,
        ]}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid
        extraScrollHeight={Platform.OS === 'ios' ? 40 : 20}
        showsVerticalScrollIndicator={false}
      >
        {/* User Identity Card */}
        <View style={styles.userCard}>
          <View style={styles.avatarWrap}>
            {user?.avatar ? (
              <Image source={{ uri: resolveImageUrl(user.avatar) || undefined }} style={styles.avatarImage} contentFit="cover" />
            ) : (
              <View style={styles.avatarFallback}>
                <LucideIcon name="User" size={24} color="#1D4ED8" />
              </View>
            )}
            <View style={styles.verifiedDot}>
              <LucideIcon name="Check" size={9} color="#ffffff" />
            </View>
          </View>

          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={1}>
              {user?.name || 'My Account'}
            </Text>
            <Text style={styles.userIdentifier} numberOfLines={1}>
              {getMaskedIdentifier()}
            </Text>
          </View>

          <View style={styles.shieldPill}>
            <LucideIcon name="Shield" size={13} color="#059669" />
            <Text style={styles.shieldPillText}>Secure</Text>
          </View>
        </View>

        {/* Step 1: Send OTP Section */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={[styles.stepNumberBadge, { backgroundColor: otpSent ? '#ECFDF5' : '#EEF2FF' }]}>
              <Text style={[styles.stepNumberText, { color: otpSent ? '#059669' : '#4F46E5' }]}>
                {otpSent ? '✓' : '1'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Verification Code</Text>
              <Text style={styles.sectionSubtitle}>
                {otpSent
                  ? `Code sent to ${maskedDestination || getMaskedIdentifier()}`
                  : 'An OTP will be sent to your registered contact'}
              </Text>
            </View>
          </View>

          {!otpSent ? (
            <TouchableOpacity
              onPress={handleSendOtp}
              disabled={isSendingOtp}
              style={styles.primaryActionButton}
              activeOpacity={0.8}
            >
              {isSendingOtp ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <LucideIcon name="Mail" size={16} color="#ffffff" />
                  <Text style={styles.primaryActionButtonText}>Send Verification Code</Text>
                </>
              )}
            </TouchableOpacity>
          ) : (
            <View style={styles.otpInputBlock}>
              <View style={styles.inputLabelRow}>
                <Text style={styles.inputLabel}>Enter 6-Digit OTP</Text>
                {countdown > 0 ? (
                  <Text style={styles.countdownText}>Resend in {countdown}s</Text>
                ) : (
                  <TouchableOpacity onPress={handleSendOtp} disabled={isSendingOtp}>
                    <Text style={styles.resendLinkText}>Resend Code</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.textInputWrap}>
                <LucideIcon name="Key" size={18} color="#64748b" style={styles.inputLeadingIcon} />
                <TextInput
                  ref={otpInputRef}
                  value={otpCode}
                  onChangeText={(text) => setOtpCode(text.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  placeholderTextColor="#94a3b8"
                  keyboardType="number-pad"
                  maxLength={6}
                  style={styles.otpTextInput}
                  autoFocus
                />
                {otpCode.length === 6 && (
                  <View style={styles.validCheckBadge}>
                    <LucideIcon name="Check" size={12} color="#ffffff" />
                  </View>
                )}
              </View>
              <Text style={styles.helperText}>
                Check your inbox and spam/junk folder for the code from Needs2U.
              </Text>
            </View>
          )}
        </View>

        {/* Step 2: New Password Section */}
        <View style={[styles.sectionCard, !otpSent && styles.cardDisabled]}>
          <View style={styles.sectionHeaderRow}>
            <View style={[styles.stepNumberBadge, { backgroundColor: isFormValid ? '#ECFDF5' : '#F1F5F9' }]}>
              <Text style={[styles.stepNumberText, { color: isFormValid ? '#059669' : '#64748B' }]}>
                {isFormValid ? '✓' : '2'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Set New Password</Text>
              <Text style={styles.sectionSubtitle}>Choose a strong, unique password</Text>
            </View>
          </View>

          {/* New Password Input */}
          <View style={styles.fieldWrap}>
            <Text style={styles.inputLabel}>New Password</Text>
            <View style={styles.textInputWrap}>
              <LucideIcon name="Lock" size={18} color="#64748b" style={styles.inputLeadingIcon} />
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="At least 6 characters"
                placeholderTextColor="#94a3b8"
                secureTextEntry={!showNewPassword}
                editable={otpSent}
                style={styles.textInput}
              />
              <TouchableOpacity
                onPress={() => setShowNewPassword(!showNewPassword)}
                style={styles.eyeButton}
                activeOpacity={0.7}
              >
                <LucideIcon
                  name={showNewPassword ? 'EyeOff' : 'Eye'}
                  size={18}
                  color="#64748b"
                />
              </TouchableOpacity>
            </View>
            {newPassword.length > 0 && (
              <View style={styles.passwordHintRow}>
                <LucideIcon
                  name={newPassword.length >= 6 ? 'Check' : 'AlertCircle'}
                  size={12}
                  color={newPassword.length >= 6 ? '#059669' : '#dc2626'}
                />
                <Text
                  style={[
                    styles.passwordHintText,
                    { color: newPassword.length >= 6 ? '#059669' : '#dc2626' },
                  ]}
                >
                  {newPassword.length >= 6 ? 'Password meets minimum length' : 'Must be at least 6 characters'}
                </Text>
              </View>
            )}
          </View>

          {/* Confirm Password Input */}
          <View style={[styles.fieldWrap, { marginTop: 14 }]}>
            <Text style={styles.inputLabel}>Confirm New Password</Text>
            <View
              style={[
                styles.textInputWrap,
                passwordsMatch && styles.inputSuccessBorder,
                passwordsMismatch && styles.inputErrorBorder,
              ]}
            >
              <LucideIcon name="Lock" size={18} color="#64748b" style={styles.inputLeadingIcon} />
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Re-enter your new password"
                placeholderTextColor="#94a3b8"
                secureTextEntry={!showConfirmPassword}
                editable={otpSent}
                style={styles.textInput}
              />
              <TouchableOpacity
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                style={styles.eyeButton}
                activeOpacity={0.7}
              >
                <LucideIcon
                  name={showConfirmPassword ? 'EyeOff' : 'Eye'}
                  size={18}
                  color="#64748b"
                />
              </TouchableOpacity>
            </View>

            {passwordsMatch && (
              <View style={styles.passwordHintRow}>
                <LucideIcon name="Check" size={12} color="#059669" />
                <Text style={[styles.passwordHintText, { color: '#059669' }]}>
                  Passwords match perfectly
                </Text>
              </View>
            )}
            {passwordsMismatch && (
              <View style={styles.passwordHintRow}>
                <LucideIcon name="AlertCircle" size={12} color="#dc2626" />
                <Text style={[styles.passwordHintText, { color: '#dc2626' }]}>
                  Passwords do not match
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          onPress={handleUpdatePassword}
          disabled={!isFormValid || isSubmitting}
          style={[
            styles.submitButton,
            isFormValid ? styles.submitButtonActive : styles.submitButtonDisabled,
          ]}
          activeOpacity={0.85}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <LucideIcon name="Lock" size={18} color="#ffffff" />
              <Text style={styles.submitButtonText}>Update Password</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Security Notice Note */}
        <View style={styles.securityNotice}>
          <LucideIcon name="Info" size={14} color="#64748b" />
          <Text style={styles.securityNoticeText}>
            After changing your password, your current active session will remain signed in securely.
          </Text>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  avatarWrap: {
    position: 'relative',
    marginRight: 12,
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    backgroundColor: '#059669',
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  userIdentifier: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  shieldPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 4,
  },
  shieldPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  cardDisabled: {
    opacity: 0.6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  stepNumberBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  stepNumberText: {
    fontSize: 13,
    fontWeight: '800',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  primaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#083281',
    paddingVertical: 13,
    borderRadius: 14,
    gap: 8,
    marginTop: 4,
  },
  primaryActionButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  otpInputBlock: {
    marginTop: 4,
  },
  inputLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  countdownText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
  },
  resendLinkText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#083281',
  },
  textInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  inputSuccessBorder: {
    borderColor: '#059669',
    backgroundColor: '#F0FDF4',
  },
  inputErrorBorder: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  inputLeadingIcon: {
    marginRight: 10,
  },
  otpTextInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 10,
    color: '#0F172A',
    paddingVertical: 10,
  },
  validCheckBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helperText: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 6,
    lineHeight: 14,
  },
  fieldWrap: {
    marginBottom: 4,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    paddingVertical: 12,
  },
  eyeButton: {
    padding: 6,
  },
  passwordHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 5,
    marginLeft: 2,
  },
  passwordHintText: {
    fontSize: 10,
    fontWeight: '600',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 16,
    gap: 8,
    marginTop: 8,
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  submitButtonActive: {
    backgroundColor: '#083281',
  },
  submitButtonDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.2,
  },
  securityNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    paddingHorizontal: 10,
  },
  securityNoticeText: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 16,
    flex: 1,
  },
});
