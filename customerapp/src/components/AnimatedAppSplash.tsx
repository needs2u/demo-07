import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Dimensions, View, Image } from 'react-native';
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

const { width, height } = Dimensions.get('window');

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

    logoScale.value = withSequence(
      withTiming(1.05, { duration: 300 }), // Gentle pulse up
      withTiming(1.0, { duration: 300 }), // Pulse down
      withDelay(150, withTiming(0, { duration: 400 })) // Zoom out to disappear
    );

    bgScale.value = withDelay(700, withTiming(10, { duration: 600 }));
    bgOpacity.value = withDelay(700, withTiming(0, { duration: 600 }));
    contentOpacity.value = withDelay(700, withTiming(1, { duration: 500 }));

    const timer = setTimeout(() => {
      setIsAnimationComplete(true);
    }, 1300);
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
    ...StyleSheet.absoluteFillObject,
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
