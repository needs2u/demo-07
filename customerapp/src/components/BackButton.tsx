import React from 'react';
import { Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { LucideIcon } from './LucideIcon';

interface BackButtonProps {
  onPress: () => void;
  // Spacing/positioning from the screen (margins, absolute placement)
  style?: StyleProp<ViewStyle>;
}

// The one back button used on every screen: the solid blue circle with a
// white arrow that the Services page introduced.
export const BackButton: React.FC<BackButtonProps> = ({ onPress, style }) => (
  <Pressable
    onPress={onPress}
    hitSlop={8}
    accessibilityRole="button"
    accessibilityLabel="Go back"
    style={({ pressed }) => [styles.button, style, pressed && styles.pressed]}
  >
    <LucideIcon name="ArrowLeft" size={18} color="#FFFFFF" />
  </Pressable>
);

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#1D4ED8',
    borderRadius: 999,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  pressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.9,
  },
});

export default BackButton;
