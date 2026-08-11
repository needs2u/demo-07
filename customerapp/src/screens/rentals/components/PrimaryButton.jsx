import React from 'react';
import { Text, TouchableOpacity, ActivityIndicator } from 'react-native';

export default function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  className: extraClass = '',
}) {
  const variants = {
    primary: 'bg-primary',
    outline: 'bg-white border-2 border-primary',
    secondary: 'bg-primary-light',
  };

  const textVariants = {
    primary: 'text-white',
    outline: 'text-primary',
    secondary: 'text-primary',
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      className={`py-4 rounded-xl items-center justify-center ${variants[variant]} ${
        disabled ? 'opacity-50' : ''
      } ${extraClass}`}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? '#FFFFFF' : '#083281'} />
      ) : (
        <Text className={`text-base font-bold ${textVariants[variant]}`}>
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}
