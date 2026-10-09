import React from 'react';
import { View, Text } from 'react-native';

// How strong a password is, 0 to 4, from what it is made of. One point each
// for: at least 8 characters; both small and capital letters; a number; a
// symbol. A password under 6 characters never scores above 1, however
// varied, because it is too short to be strong.
export const passwordScore = (password: string): number => {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (password.length < 6) return Math.min(score, 1);
  // Something was typed, so at least one bar shows.
  return Math.max(score, 1);
};

const LEVELS = [
  { label: '', color: '#e2e8f0' },
  { label: 'Weak', color: '#ef4444' },
  { label: 'Fair', color: '#f59e0b' },
  { label: 'Good', color: '#3b82f6' },
  { label: 'Strong', color: '#16a34a' },
];

// Four bars under a password field that fill in as the password gets
// stronger, with the word for it and a hint about what is still missing.
// Shows nothing until something has been typed.
export const PasswordStrength: React.FC<{ password: string }> = ({ password }) => {
  if (!password) return null;
  const score = passwordScore(password);
  const level = LEVELS[score];
  const missing = [
    password.length >= 8 ? null : '8+ characters',
    /[a-z]/.test(password) && /[A-Z]/.test(password) ? null : 'capital and small letters',
    /\d/.test(password) ? null : 'a number',
    /[^A-Za-z0-9]/.test(password) ? null : 'a symbol',
  ].filter(Boolean) as string[];

  return (
    <View style={{ marginTop: 8 }} accessible accessibilityLabel={`Password strength: ${level.label}`}>
      <View style={{ flexDirection: 'row' }}>
        {[1, 2, 3, 4].map((bar) => (
          <View
            key={bar}
            style={{ flex: 1, height: 4, borderRadius: 2, marginRight: bar === 4 ? 0 : 5, backgroundColor: bar <= score ? level.color : '#e2e8f0' }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', marginTop: 5 }}>
        <Text style={{ fontSize: 11, fontWeight: '800', color: level.color }}>{level.label}</Text>
        {missing.length > 0 ? (
          <Text style={{ flex: 1, fontSize: 11, fontWeight: '500', color: '#94a3b8', marginLeft: 6 }} numberOfLines={2}>
            Add {missing.join(', ')}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

export default PasswordStrength;
