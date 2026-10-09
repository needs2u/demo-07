import React, { useEffect, useRef, useState } from 'react';
import { TouchableOpacity, View, Animated, Easing, Alert, Linking, Platform, ToastAndroid, StyleProp, ViewStyle } from 'react-native';
import { LucideIcon } from './LucideIcon';
import { useVoiceRecognition } from '../lib/useVoiceRecognition';

interface VoiceSearchButtonProps {
  // Called with the spoken text as it is recognised, so it fills the search field live
  onResult: (text: string) => void;
  // Only report the finished phrase — for mics whose result navigates to another screen
  finalOnly?: boolean;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

const LISTENING_COLOR = '#EF4444';

const notify = (message: string, permissionBlocked: boolean) => {
  if (permissionBlocked) {
    Alert.alert('Microphone access', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open Settings', onPress: () => Linking.openSettings() },
    ]);
  } else if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.LONG);
  } else {
    Alert.alert('Voice search', message);
  }
};

// Mic chip for a search bar: tap to speak, tap again to stop. Tinted when idle;
// solid red with a pulsing ring while listening.
// Same blue as the active tab icon (AppNavigator's activeTabColor).
const MIC_ICON_COLOR = '#1D4ED8';

export const VoiceSearchButton: React.FC<VoiceSearchButtonProps> = ({
  onResult,
  finalOnly = false,
  size = 16,
  color = '#083281',
  style,
}) => {
  const [active, setActive] = useState(false);
  const { isListening, transcript, statusMessage, errorOccurred, permissionBlocked, start, stop, reset } =
    useVoiceRecognition({ active, onFinalResult: finalOnly ? onResult : undefined });
  const wasListening = useRef(false);
  const chip = size + 14;
  // With no chip around it the mic is drawn larger, filling the space the
  // chip took. The tap area stays the same.
  const iconSize = size + 8;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) return;
    reset();
    start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(0);
    };
  }, [active]);

  useEffect(() => {
    if (active && transcript && !finalOnly) onResult(transcript);
  }, [transcript]);

  // Recognition ended on its own (user stopped talking)
  useEffect(() => {
    if (isListening) {
      wasListening.current = true;
    } else if (wasListening.current) {
      wasListening.current = false;
      setActive(false);
    }
  }, [isListening]);

  useEffect(() => {
    if (!errorOccurred) return;
    notify(statusMessage, permissionBlocked);
    setActive(false);
  }, [errorOccurred]);

  // Leaving the screen mid-sentence must not keep the microphone open
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => () => {
    if (activeRef.current) stop(true);
  }, []);

  return (
    <TouchableOpacity
      onPress={() => {
        if (active) stop();
        else setActive(true);
      }}
      style={[{ marginLeft: 6 }, style]}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel={active ? 'Stop voice search' : 'Voice search'}
    >
      {active && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: chip,
            height: chip,
            borderRadius: chip / 2,
            backgroundColor: LISTENING_COLOR,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
          }}
        />
      )}
      <View
        style={{
          width: chip,
          height: chip,
          borderRadius: chip / 2,
          alignItems: 'center',
          justifyContent: 'center',
          // No chip behind the mic when idle; it fills in only while listening.
          backgroundColor: active ? LISTENING_COLOR : 'transparent',
        }}
      >
        {/* The mic itself is always the blue of the selected tab in the
            bottom bar; `color` only tints the chip behind it. */}
        <LucideIcon name="Mic" size={active ? size : iconSize} color={active ? '#FFFFFF' : MIC_ICON_COLOR} />
      </View>
    </TouchableOpacity>
  );
};
