import React, { useState } from 'react';
import { TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { LucideIcon } from './LucideIcon';
import { VoiceSearchModal } from './VoiceSearchModal';

interface VoiceSearchButtonProps {
  onResult: (text: string) => void;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
  placeholderHint?: string;
  sampleSuggestions?: string[];
}

// Mic icon for a search bar; opens the voice modal and hands back the spoken text
export const VoiceSearchButton: React.FC<VoiceSearchButtonProps> = ({
  onResult,
  size = 16,
  color = '#083281',
  style,
  placeholderHint,
  sampleSuggestions,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        style={[{ padding: 4, marginLeft: 4 }, style]}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel="Voice search"
      >
        <LucideIcon name="Mic" size={size} color={color} />
      </TouchableOpacity>
      <VoiceSearchModal
        visible={open}
        onClose={() => setOpen(false)}
        onSpeechResult={onResult}
        placeholderHint={placeholderHint}
        sampleSuggestions={sampleSuggestions}
      />
    </>
  );
};
