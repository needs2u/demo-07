import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, Image } from 'react-native';
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withDelay,
  runOnJS
} from 'react-native-reanimated';
import { useStore } from '../store/useStore';

interface AnimatedAppSplashProps {
  children: React.ReactNode;
}

export const AnimatedAppSplash: React.FC<AnimatedAppSplashProps> = ({ children }) => {
  const isAuthLoading = useStore((s) => s.isAuthLoading);
  const [isAnimationComplete, setIsAnimationComplete] = useState(false);
  const hasRevealedRef = useRef(false);

  // Animation values
  const logoScale = useSharedValue(0);
  const logoOpacity = useSharedValue(0);
  const bgScale = useSharedValue(1);
  const bgOpacity = useSharedValue(1);
  const contentOpacity = useSharedValue(0);

  // Logo entrance plays immediately — independent of data loading.
  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 400 });
    logoScale.value = withSequence(
      withSpring(1.1, { damping: 10, stiffness: 100 }), // Overshoot
      withSpring(1.0, { damping: 15, stiffness: 150 }) // Settle
    );
  }, []);

  // Reveal only once checkAuth() has actually finished, instead of on a
  // fixed timer. A fixed delay meant a slow first-launch network/storage
  // check (nothing cached yet) could still be resolving when the splash
  // faded, dumping the user onto a screen that then visibly snapped into
  // its real state a moment later (the "Guest" flash / shake reported on
  // first open only — a warm second launch just happened to finish inside
  // the old fixed window, hiding the bug).
  useEffect(() => {
    if (isAuthLoading || hasRevealedRef.current) return;
    hasRevealedRef.current = true;

    // Was a fixed ~1300ms sequence (pulse 600ms + 150ms hold + 400ms fade,
    // with the background/content cross-fade not even starting until
    // 700ms in) added on top of whatever checkAuth/font loading already
    // took — a flat tax on every single app open regardless of how fast
    // the real work finished. Compressed proportionally to ~800ms total;
    // still a deliberate, smooth pulse-and-fade (not an abrupt cut), just
    // without padding the perceived load time for no reason.
    logoScale.value = withSequence(
      withTiming(1.05, { duration: 200 }), // Gentle pulse up
      withTiming(1.0, { duration: 200 }), // Pulse down
      withDelay(100, withTiming(0, { duration: 300 })) // Zoom out to disappear
    );

    bgScale.value = withDelay(400, withTiming(10, { duration: 400 }));
    bgOpacity.value = withDelay(400, withTiming(0, { duration: 400 }));
    contentOpacity.value = withDelay(400, withTiming(1, { duration: 350 }));

    const timer = setTimeout(() => {
      setIsAnimationComplete(true);
    }, 800);
    return () => clearTimeout(timer);
  }, [isAuthLoading]);

  const logoAnimatedStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const bgAnimatedStyle = useAnimatedStyle(() => ({
    opacity: bgOpacity.value,
    transform: [{ scale: bgScale.value }],
  }));

  const contentAnimatedStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
  }));

  return (
    <View style={{ flex: 1 }}>
      <Reanimated.View style={[styles.contentContainer, contentAnimatedStyle]}>
        {children}
      </Reanimated.View>

      {!isAnimationComplete && (
        <Reanimated.View style={[styles.overlay, bgAnimatedStyle]} pointerEvents="none">
          <Reanimated.View style={[styles.logoContainer, logoAnimatedStyle]}>
            <Image
              source={require('../../assets/n2pics/logo-full-color.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </Reanimated.View>
        </Reanimated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  contentContainer: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  logoContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoImage: {
    width: 200,
    height: 200,
  },
});

export default AnimatedAppSplash;
