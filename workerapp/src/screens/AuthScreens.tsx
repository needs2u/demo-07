import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Platform,
  Animated,
  Alert
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { sendOtp, verifyOtp, googleLogin } from '../lib/api';
import { signInWithGoogle } from '../lib/googleAuth';
import { Button, Input, Card } from '../components/UI';
import { 
  ShieldIcon, 
  AwardIcon, 
  WalletIcon, 
  MapPinIcon, 
  ArrowRightIcon, 
  PhoneIcon, 
  EyeIcon, 
  EyeOffIcon,
  WrenchIcon,
  UserIcon,
  TruckIcon,
  ZapIcon,
  LockIcon
} from '../components/CustomIcons';

// ==========================================
// 1. SPLASH SCREEN
// ==========================================
interface SplashScreenProps {
  onNext: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onNext }) => {
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0)).current;
  const bgScale = useRef(new Animated.Value(1)).current;
  const bgOpacity = useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    Animated.timing(logoOpacity, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    
    Animated.sequence([
      Animated.spring(logoScale, { toValue: 1.1, friction: 5, tension: 100, useNativeDriver: true }),
      Animated.spring(logoScale, { toValue: 1.0, friction: 7, tension: 150, useNativeDriver: true }),
      Animated.delay(400),
      Animated.timing(logoScale, { toValue: 1.05, duration: 400, useNativeDriver: true }),
      Animated.timing(logoScale, { toValue: 1.0, duration: 400, useNativeDriver: true }),
      Animated.delay(200),
      Animated.timing(logoScale, { toValue: 0, duration: 400, useNativeDriver: true })
    ]).start();

    // Background expand and fade
    Animated.sequence([
      Animated.delay(1800),
      Animated.parallel([
        Animated.timing(bgScale, { toValue: 10, duration: 600, useNativeDriver: true }),
        Animated.timing(bgOpacity, { toValue: 0, duration: 600, useNativeDriver: true })
      ])
    ]).start();

    const timer = setTimeout(() => {
      onNext();
    }, 2400);

    return () => clearTimeout(timer);
  }, [onNext]);

  return (
    <Animated.View style={[styles.splashOverlay, { opacity: bgOpacity, transform: [{ scale: bgScale }] }]}>
      <Animated.View style={[styles.splashLogoContainer, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}>
        <Text style={styles.splashMainText}>
          Needs<Text style={styles.splashHighlight1}>2</Text><Text style={styles.splashHighlight2}>U</Text>
        </Text>
        <Text style={styles.splashSubText}>PARTNER</Text>
      </Animated.View>
    </Animated.View>
  );
};

// ==========================================
// 2. WELCOME SCREEN
// ==========================================
interface WelcomeScreenProps {
  onRegister: () => void;
  onLogin: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onRegister, onLogin }) => {
  const insets = useSafeAreaInsets();
  const benefits = [
    { icon: <AwardIcon color="#7C3AED" size={22} />, title: 'Flexible Work', desc: 'Work whenever you want, earn on your terms.', bg: '#f3e8ff' },
    { icon: <WalletIcon color={COLORS.success} size={22} />, title: 'Daily Earnings', desc: 'Direct, instant transfer to your bank account.', bg: COLORS.successLight },
    { icon: <MapPinIcon color={COLORS.primary} size={22} />, title: 'Nearby Jobs', desc: 'Get local service requests within 5km of your area.', bg: COLORS.primaryLight },
    { icon: <ShieldIcon color={COLORS.info} size={22} />, title: 'Secure Payments', desc: 'Assured payouts and cancellation compensations.', bg: COLORS.infoLight }
  ];

  return (
    <ScrollView
      contentContainerStyle={[
        styles.welcomeScroll,
        // This screen's SafeAreaView (App.tsx) explicitly excludes the
        // 'bottom' edge (PartnerTabBar owns that everywhere else, but this
        // screen has no tab bar) — without this, the Register/Login buttons
        // had no gesture-nav clearance at all on some Android devices.
        { paddingBottom: 40 + Math.max(insets.bottom, 20) },
      ]}
      style={{ backgroundColor: '#FFFFFF' }}
    >
      <View style={styles.welcomeHeader}>
        <View style={styles.miniLogo}>
          <Text style={styles.miniLogoText}>N2U</Text>
        </View>
        <Text style={styles.welcomeTitle}>Needs2U Partner</Text>
        <Text style={styles.welcomeSub}>Empowering partners & professionals like you</Text>
      </View>

      <View style={styles.benefitsContainer}>
        {benefits.map((b, i) => (
          <Card key={i} style={styles.benefitCard}>
            <View style={[styles.benefitIconWrapper, { backgroundColor: b.bg }]}>{b.icon}</View>
            <View style={styles.benefitTextWrapper}>
              <Text style={styles.benefitTitle}>{b.title}</Text>
              <Text style={styles.benefitDesc}>{b.desc}</Text>
            </View>
          </Card>
        ))}
      </View>

      <View style={styles.welcomeActions}>
        <Button 
          title="Register as Partner" 
          onPress={onRegister} 
          variant="primary" 
          size="lg" 
          style={styles.actionBtn}
          icon={<ArrowRightIcon color="#fff" size={20} />}
        />
        <Button 
          title="Already Registered? Login" 
          onPress={onLogin} 
          variant="outline" 
          size="lg" 
          style={[styles.actionBtn, { marginTop: 12 }]}
        />
      </View>
    </ScrollView>
  );
};

// ==========================================
// 3. LOGIN SCREEN
// ==========================================
interface LoginScreenProps {
  onLoginSuccess: (mobile: string, isSimulation: boolean, confirmation?: any) => void;
  onGoogleLoginSuccess: (result: { exists: boolean; worker?: any; token?: string; email?: string; name?: string }) => void;
  onBack: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
  onGoogleLoginSuccess,
  onBack
}) => {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.includes('@') || email.trim().length < 5) {
      setError('Please enter a valid email address');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const response = await sendOtp(email);
      setLoading(false);
      if (response.success) {
        alert("Verification code has been sent.");
        onLoginSuccess(email, false, null); // false to enforce 6 digits in OTPScreen
      } else {
        setError(response.message || 'Failed to send OTP');
      }
    } catch (err: any) {
      setLoading(false);
      setError(err.response?.data?.message || 'Server error. Please try again.');
    }
  };

  // Opens Google's consent screen via Supabase Auth (see lib/googleAuth.ts),
  // then exchanges the resulting Supabase session for our own app JWT via
  // /workers/google-login — same "exists / doesn't exist" contract as the
  // OTP flow above.
  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const accessToken = await signInWithGoogle();
      const response = await googleLogin(accessToken);
      if (response.exists && response.worker) {
        onGoogleLoginSuccess({ exists: true, worker: response.worker, token: response.token });
      } else {
        onGoogleLoginSuccess({ exists: false, email: response.email, name: response.name });
      }
    } catch (err: any) {
      if (err?.message !== 'Google Sign-In was cancelled') {
        alert(err?.response?.data?.message || err?.message || 'Google Sign-In failed. Please try again.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      contentContainerStyle={[
        styles.authScroll,
        // Same gesture-nav clearance gap as WelcomeScreen above — this
        // screen's SafeAreaView excludes the 'bottom' edge, and authScroll
        // had no bottom padding at all.
        { paddingBottom: 30 + Math.max(insets.bottom, 20) },
      ]}
      style={{ backgroundColor: '#FFFFFF' }}
      enableOnAndroid
      keyboardShouldPersistTaps="handled"
      extraScrollHeight={20}
    >
      <TouchableOpacity style={styles.backBtn} onPress={onBack}>
        <Text style={styles.backBtnText}>Back</Text>
      </TouchableOpacity>

      <View style={styles.authHeader}>
        <Text style={styles.authTitle}>Welcome Back!</Text>
        <Text style={styles.authSub}>Enter your email address to sign in or register</Text>
      </View>

      <Card style={styles.authCard}>
        <Input 
          label="Email Address" 
          placeholder="Enter your registered email" 
          value={email}
          onChangeText={(val) => setEmail(val.trim())}
          keyboardType="email-address"
          autoCapitalize="none"
          icon={<UserIcon color={COLORS.textMuted} size={20} />}
        />

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Button 
          title={loading ? "Sending OTP..." : "Send Verification Code"} 
          onPress={handleLogin} 
          variant="primary" 
          size="lg" 
          style={styles.submitBtn}
          disabled={loading}
          loading={loading}
        />
      </Card>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>OR SIGN IN WITH</Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={styles.socialRow}>
        <TouchableOpacity
          style={[styles.socialBtn, { width: '100%' }]}
          onPress={handleGoogleSignIn}
          disabled={googleLoading}
        >
          {googleLoading ? (
            <ActivityIndicator color={COLORS.primary} size="small" />
          ) : (
            <>
              <Text style={styles.socialTextGoogle}>G</Text>
              <Text style={styles.socialLabel}>Continue with Google</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAwareScrollView>
  );
};

// ==========================================
// 4. OTP VERIFICATION SCREEN
// ==========================================
interface OTPScreenProps {
  mobile: string;
  confirmation: any;
  isSimulation: boolean;
  onVerifySuccess: (result: { exists: boolean; worker?: any; idToken?: string; token?: string }) => void;
  onBack: () => void;
}

export const OTPScreen: React.FC<OTPScreenProps> = ({
  mobile,
  confirmation,
  isSimulation,
  onVerifySuccess,
  onBack
}) => {
  const insets = useSafeAreaInsets();
  const digitCount = 6;
  const [otp, setOtp] = useState<string[]>(Array(digitCount).fill(''));
  const [timer, setTimer] = useState(30);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRefs = useRef<Array<TextInput | null>>([]);

  useEffect(() => {
    setOtp(Array(digitCount).fill(''));
    inputRefs.current = Array(digitCount).fill(null);
  }, [digitCount]);

  React.useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => setTimer(t => t - 1), 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  const handleVerify = async () => {
    const fullOtp = otp.join('');
    if (fullOtp.length < digitCount) {
      setError(`Please enter complete ${digitCount}-digit OTP`);
      return;
    }
    setError('');
    setLoading(true);
    try {
      const response = await verifyOtp(mobile, fullOtp);
      setLoading(false);
      if (response.success) {
        onVerifySuccess({ exists: response.exists, worker: response.worker, token: response.token });
      } else {
        Alert.alert('Invalid OTP', response.message || 'The OTP you entered is incorrect. Please try again.');
      }
    } catch (err: any) {
      setLoading(false);
      Alert.alert('Invalid OTP', err.response?.data?.message || 'The OTP you entered is incorrect. Please try again.');
    }
  };

  const handleOtpInput = (val: string, index: number) => {
    const cleaned = val.replace(/\D/g, '');
    const newOtp = [...otp];
    newOtp[index] = cleaned;
    setOtp(newOtp);
    setError('');

    // Auto-focus next input
    if (cleaned && index < digitCount - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace') {
      if (otp[index] === '' && index > 0) {
        const newOtp = [...otp];
        newOtp[index - 1] = '';
        setOtp(newOtp);
        inputRefs.current[index - 1]?.focus();
      }
    }
  };

  const handleResend = async () => {
    setError('');
    setTimer(30);
    setOtp(Array(digitCount).fill(''));
    try {
      const response = await sendOtp(mobile);
      if (response.success) {
        alert("A new verification code has been generated.");
        inputRefs.current[0]?.focus();
      } else {
        setError(response.message || 'Failed to resend OTP');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to resend OTP');
    }
  };

  return (
    <View style={[styles.otpContainer, { paddingBottom: 20 + Math.max(insets.bottom, 20) }]}>
      <TouchableOpacity style={styles.backBtn} onPress={onBack}>
        <Text style={styles.backBtnText}>Back</Text>
      </TouchableOpacity>

      <View style={styles.authHeader}>
        <Text style={styles.authTitle}>Verify OTP</Text>
        <Text style={styles.authSub}>Sent a {digitCount}-digit code to {mobile || 'test@needs2u.com'}</Text>
      </View>

      <Card style={styles.authCard}>
        <View style={styles.otpRow}>
          {otp.map((digit, idx) => (
            <TextInput
              key={idx}
              ref={(ref) => { inputRefs.current[idx] = ref; }}
              style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
              keyboardType="number-pad"
              maxLength={1}
              value={digit}
              onChangeText={(val: string) => handleOtpInput(val, idx)}
              onKeyPress={(e) => handleKeyPress(e, idx)}
              placeholder="-"
              placeholderTextColor={COLORS.textMuted}
              blurOnSubmit={false}
              selectTextOnFocus
            />
          ))}
        </View>

        {error ? <Text style={styles.errorTextCenter}>{error}</Text> : null}

        <Button 
          title={loading ? "Verifying..." : "Verify & Proceed"} 
          onPress={handleVerify} 
          variant="primary" 
          size="lg" 
          style={styles.submitBtn}
          disabled={loading}
          loading={loading}
        />

        <View style={styles.resendRow}>
          {timer > 0 ? (
            <Text style={styles.resendTimer}>Resend OTP in {timer}s</Text>
          ) : (
            <TouchableOpacity onPress={handleResend}>
              <Text style={styles.resendActive}>Resend OTP</Text>
            </TouchableOpacity>
          )}
        </View>
      </Card>
    </View>
  );
};

// ==========================================
// CUSTOM STYLING (AUTH FLOWS)
// ==========================================


const styles = StyleSheet.create({
  // Splash Screen (Animated to match customerapp)
  splashOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#063970', // Brand Navy Blue to match customerapp
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  splashLogoContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2ea01b',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 10,
  },
  splashMainText: {
    fontSize: 56,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -1,
  },
  splashHighlight1: {
    color: '#2ea01b', // Brand Green
  },
  splashHighlight2: {
    color: '#612e9b', // Brand Purple
  },
  splashSubText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2ea01b',
    letterSpacing: 6,
    marginTop: -5,
  },

  // Welcome Screen
  welcomeScroll: {
    padding: 20,
    paddingBottom: 40,
  },
  welcomeHeader: {
    alignItems: 'center',
    marginTop: 30,
    marginBottom: 25,
  },
  miniLogo: {
    backgroundColor: COLORS.primary,
    width: 50,
    height: 50,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  miniLogoText: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textOnPrimary,
  },
  welcomeTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  welcomeSub: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    paddingHorizontal: 20,
  },
  benefitsContainer: {
    marginBottom: 20,
  },
  benefitCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginVertical: 6,
    borderRadius: 14,
  },
  benefitIconWrapper: {
    backgroundColor: COLORS.primaryLight,
    padding: 10,
    borderRadius: 12,
    marginRight: 14,
  },
  benefitTextWrapper: {
    flex: 1,
  },
  benefitTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  benefitDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  welcomeActions: {
    marginTop: 10,
    width: '100%',
  },
  actionBtn: {
    width: '100%',
  },

  // Auth / Login Screen
  authScroll: {
    padding: 20,
    paddingTop: 30,
  },
  backBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  authHeader: {
    marginBottom: 20,
  },
  authTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  authSub: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  authCard: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '500',
    marginTop: 4,
    marginBottom: 8,
  },
  errorTextCenter: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginVertical: 10,
  },
  forgotText: {
    fontSize: 13,
    color: COLORS.primaryDark,
    fontWeight: '600',
  },
  submitBtn: {
    width: '100%',
    marginTop: 10,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 25,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '700',
    marginHorizontal: 12,
  },
  socialRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 40,
  },
  socialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    height: 48,
  },
  socialTextGoogle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#EA4335',
    marginRight: 8,
  },
  socialTextFB: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1877F2',
    marginRight: 8,
  },
  socialLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },

  // OTP Screen
  otpContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 20,
    paddingTop: 30,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 20,
  },
  otpBox: {
    width: 42,
    height: 52,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  otpBoxFilled: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surface,
  },
  resendRow: {
    alignItems: 'center',
    marginTop: 20,
  },
  resendTimer: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  resendActive: {
    fontSize: 14,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
});
