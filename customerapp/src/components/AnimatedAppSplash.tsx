import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, Image } from 'react-native';
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { useStore } from '../store/useStore';

interface AnimatedAppSplashProps {
  children: React.ReactNode;
}

// Previously an elaborate entrance-bounce + pulse + zoom-out sequence (~800ms)
// that played unconditionally on every mount, regardless of whether auth was
// already resolved by the time this mounted — since App.tsx now keeps the
// native splash up until auth is actually ready (see App.tsx's isFullyReady
// gate), this component almost never needs to visibly show anything at all
// anymore. What's left here is just a safety net for the one thing App.tsx
// can't see from outside AppNavigator: its brief (millisecond-scale) local
// nav-state-restoration read, during which AppNavigator renders null. A
// static cover (same logo/background as the native splash, no motion) that
// fades out fast once ready reads as a continuation of the native splash,
// not a second, separate, animated splash screen.
export const AnimatedAppSplash: React.FC<AnimatedAppSplashProps> = ({ children }) => {
  const isAuthLoading = useStore((s) => s.isAuthLoading);
  const [isHidden, setIsHidden] = useState(false);
  const hasHiddenRef = useRef(false);
  const overlayOpacity = useSharedValue(1);

  useEffect(() => {
    if (isAuthLoading || hasHiddenRef.current) return;
    hasHiddenRef.current = true;

    overlayOpacity.value = withTiming(0, { duration: 150 });
    const timer = setTimeout(() => setIsHidden(true), 150);
    return () => clearTimeout(timer);
  }, [isAuthLoading]);

  const overlayAnimatedStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  return (
    <View style={{ flex: 1 }}>
      {children}

      {!isHidden && (
        <Reanimated.View style={[styles.overlay, overlayAnimatedStyle]} pointerEvents="none">
          <Image
            source={require('../../assets/n2pics/logo-full-color.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </Reanimated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  logoImage: {
    width: 200,
    height: 200,
  },
});

export default AnimatedAppSplash;
