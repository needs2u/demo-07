import React from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  TextInput,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  TextInputProps
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme/colors';
import { ChevronLeftIcon } from './CustomIcons';

// 1. Card Component
interface CardProps {
  children: React.ReactNode;
  style?: any;
  onPress?: () => void;
  variant?: 'elevated' | 'outlined' | 'flat';
}

export const Card: React.FC<CardProps> = ({ 
  children, 
  style, 
  onPress, 
  variant = 'elevated' 
}) => {
  const cardStyle = [
    styles.card,
    variant === 'elevated' && styles.cardElevated,
    variant === 'outlined' && styles.cardOutlined,
    variant === 'flat' && styles.cardFlat,
    style
  ];

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={cardStyle}>
        {children}
      </TouchableOpacity>
    );
  }

  return <View style={cardStyle}>{children}</View>;
};

// 2. Button Component
interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  style?: any;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  style,
  textStyle,
  icon
}) => {
  const getButtonStyle = () => {
    switch (variant) {
      case 'primary': return [styles.btnPrimary, disabled && styles.btnDisabled];
      case 'secondary': return [styles.btnSecondary, disabled && styles.btnDisabled];
      case 'outline': return [styles.btnOutline, disabled && styles.btnDisabled];
      case 'danger': return [styles.btnDanger, disabled && styles.btnDisabled];
      case 'success': return [styles.btnSuccess, disabled && styles.btnDisabled];
      default: return [styles.btnPrimary];
    }
  };

  const getTextStyle = () => {
    let baseStyle;
    switch (variant) {
      case 'primary': baseStyle = styles.textBtnPrimary; break;
      case 'secondary': baseStyle = styles.textBtnSecondary; break;
      case 'outline': baseStyle = styles.textBtnOutline; break;
      case 'danger': baseStyle = styles.textBtnPrimary; break;
      case 'success': baseStyle = styles.textBtnPrimary; break;
      default: baseStyle = styles.textBtnPrimary; break;
    }
    return disabled ? [baseStyle, styles.textBtnDisabled] : baseStyle;
  };

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.btnBase,
        styles[`btn_${size}` as keyof typeof styles] as ViewStyle,
        ...getButtonStyle(),
        style
      ]}
    >
      {loading ? (
        <ActivityIndicator color={(disabled || loading) && variant !== 'outline' ? '#94A3B8' : (variant === 'outline' ? COLORS.primary : '#fff')} size="small" />
      ) : (
        <View style={styles.btnContentContainer}>
          {icon && <View style={styles.btnIconContainer}>{icon}</View>}
          <Text style={[styles.textBtnBase, getTextStyle(), textStyle]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

// 3. Input Component
interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  required?: boolean;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: any;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  error?: string;
  style?: any;
  // Applied to the bordered input box itself, not the outer container (which
  // also holds the label) — use this instead of `style` to reserve space for
  // something overlaid on the box (e.g. an inline button), so the label text
  // doesn't get squeezed into wrapping and throwing off the overlay's position.
  wrapperStyle?: any;
}

export const Input: React.FC<InputProps> = ({
  label,
  required = false,
  placeholder,
  value,
  onChangeText,
  secureTextEntry = false,
  keyboardType = 'default',
  icon,
  rightIcon,
  error,
  style,
  wrapperStyle,
  ...rest
}) => {
  return (
    <View style={[styles.inputContainer, style]}>
      {!!label && (
        <Text style={styles.inputLabel}>
          {label}{required && <Text style={styles.requiredAsterisk}> *</Text>}
        </Text>
      )}
      <View style={[styles.inputWrapper, error ? styles.inputWrapperError : null, wrapperStyle]}>
        {icon && <View style={styles.inputIconLeft}>{icon}</View>}
        <TextInput
          placeholder={placeholder}
          placeholderTextColor={COLORS.textMuted}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          style={styles.textInput}
          {...rest}
        />
        {rightIcon && <View style={styles.inputIconRight}>{rightIcon}</View>}
      </View>
      {!!error && <Text style={styles.inputErrorText}>{error}</Text>}
    </View>
  );
};

// 4. Badge Component
interface BadgeProps {
  label: string;
  type?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  style?: any;
}

export const Badge: React.FC<BadgeProps> = ({ label, type = 'neutral', style }) => {
  const getBadgeStyle = () => {
    switch (type) {
      case 'success': return { bg: COLORS.primaryLight, text: COLORS.primaryDark };
      case 'warning': return { bg: COLORS.warningLight, text: COLORS.warning };
      case 'danger': return { bg: COLORS.dangerLight, text: COLORS.danger };
      case 'info': return { bg: COLORS.infoLight, text: COLORS.info };
      default: return { bg: COLORS.borderLight, text: COLORS.textSecondary };
    }
  };

  const colors = getBadgeStyle();

  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }, style]}>
      <Text style={[styles.badgeText, { color: colors.text }]}>{label}</Text>
    </View>
  );
};

// 5. Header Component
interface HeaderProps {
  title: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  style?: any;
}

// The page's light sheet, rounded at the top, rising out of the blue header.
// Goes straight under a blue header.
export const SHEET_COLOR = '#F6F9FE';
export const SheetTop: React.FC = () => (
  <View style={styles.sheetTopBehind}>
    <View style={styles.sheetTop} />
  </View>
);

export const Header: React.FC<HeaderProps> = ({ title, onBack, rightAction, style }) => {
  return (
    <>
    <View style={[styles.headerContainer, style]}>
      {onBack ? (
        <TouchableOpacity onPress={onBack} style={styles.headerBackBtn}>
          <ChevronLeftIcon color="#FFFFFF" size={24} strokeWidth={2.5} />
        </TouchableOpacity>
      ) : (
        <View style={styles.headerSpacer} />
      )}
      <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
      {rightAction ? (
        <View style={styles.headerRightAction}>{rightAction}</View>
      ) : (
        <View style={styles.headerSpacer} />
      )}
    </View>
    <SheetTop />
    </>
  );
};

// 6. ProgressBar Component
interface ProgressBarProps {
  progress: number; // 0 to 1
  stepsCount?: number;
  currentStep?: number;
  style?: any;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  stepsCount,
  currentStep,
  style
}) => {
  return (
    <View style={[styles.progressOuterContainer, style]}>
      {stepsCount && currentStep && (
        <View style={styles.progressTextRow}>
          <Text style={styles.progressTextLabel}>Application Progress</Text>
          <View style={styles.progressStepBadge}>
            <Text style={styles.progressTextSteps}>Step {currentStep} of {stepsCount}</Text>
          </View>
        </View>
      )}
      <View style={styles.progressBarTrack}>
        <LinearGradient
          colors={[COLORS.accent, COLORS.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.progressBarFill, { width: `${progress * 100}%` }]}
        />
      </View>
    </View>
  );
};

// 7. OfflineToggle Component
interface OfflineToggleProps {
  isOnline: boolean;
  onToggle: () => void;
  loading?: boolean;
}

export const OfflineToggle: React.FC<OfflineToggleProps> = ({ isOnline, onToggle, loading = false }) => {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onToggle}
      disabled={loading}
      style={[
        styles.toggleTrack,
        isOnline ? styles.toggleTrackOnline : styles.toggleTrackOffline,
        loading ? { opacity: 0.6 } : null
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={isOnline ? COLORS.success : COLORS.textSecondary} />
      ) : (
        <View style={[
          styles.toggleDot,
          isOnline ? styles.toggleDotOnline : styles.toggleDotOffline
        ]} />
      )}
      <Text style={[
        styles.toggleText,
        isOnline ? styles.toggleTextOnlineColor : styles.toggleTextOfflineColor
      ]}>
        {isOnline ? 'Online' : 'Offline'}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  // Cards
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginVertical: 8,
  },
  cardElevated: {
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  cardOutlined: {
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardFlat: {
    backgroundColor: COLORS.background,
  },

  // Buttons
  btnBase: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  btn_sm: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  btn_md: {
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  btn_lg: {
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  btnPrimary: {
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  btnSecondary: {
    backgroundColor: COLORS.secondary,
  },
  btnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  btnDanger: {
    backgroundColor: COLORS.danger,
  },
  btnSuccess: {
    backgroundColor: COLORS.success,
  },
  btnDisabled: {
    backgroundColor: '#E2E8F0',
    shadowOpacity: 0,
    elevation: 0,
  },
  textBtnDisabled: {
    color: '#94A3B8',
  },
  btnContentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnIconContainer: {
    marginRight: 8,
  },
  textBtnBase: {
    fontSize: 16,
    fontWeight: '600',
  },
  textBtnPrimary: {
    color: COLORS.textOnPrimary,
  },
  textBtnSecondary: {
    color: COLORS.textOnPrimary,
  },
  textBtnOutline: {
    color: COLORS.primary,
  },

  // Inputs
  inputContainer: {
    marginVertical: 8,
    width: '100%',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  requiredAsterisk: {
    color: COLORS.danger,
    fontWeight: '700',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    height: 50,
    paddingHorizontal: 12,
  },
  inputWrapperError: {
    borderColor: COLORS.danger,
    backgroundColor: COLORS.dangerLight,
  },
  inputIconLeft: {
    marginRight: 10,
  },
  inputIconRight: {
    marginLeft: 10,
  },
  textInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 15,
    height: '100%',
    padding: 0,
  },
  inputErrorText: {
    color: COLORS.danger,
    fontSize: 12,
    marginTop: 4,
  },

  // Badges
  badge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Headers
  sheetTopBehind: {
    backgroundColor: '#0B2A6F',
  },
  sheetTop: {
    height: 20,
    backgroundColor: SHEET_COLOR,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#0B2A6F',
  },
  headerBackBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    flex: 1,
    marginHorizontal: 8,
  },
  headerRightAction: {
    alignItems: 'flex-end',
  },
  headerSpacer: {
    width: 32,
  },

  // Progress Bars
  progressOuterContainer: {
    width: '100%',
    marginVertical: 10,
  },
  progressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressTextLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  progressStepBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  progressTextSteps: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: COLORS.borderLight,
    borderRadius: 4,
    width: '100%',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },

  // OfflineToggle
  toggleTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 19,
    width: 125,
    justifyContent: 'space-between',
    position: 'relative',
  },
  toggleTrackOnline: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: '#10b981',
  },
  toggleTrackOffline: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  toggleDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    position: 'absolute',
  },
  toggleDotOnline: {
    right: 5,
    backgroundColor: '#10b981',
  },
  toggleDotOffline: {
    left: 5,
    backgroundColor: '#ef4444',
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '800',
    flex: 1,
    textAlign: 'center',
  },
  toggleTextOnlineColor: {
    color: '#065f46',
    marginRight: 24,
  },
  toggleTextOfflineColor: {
    color: '#991b1b',
    marginLeft: 24,
  },
});
