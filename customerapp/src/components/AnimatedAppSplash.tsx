import React, { useEffect, useState } from 'react';
import { StyleSheet, Dimensions, View } from 'react-native';
import Reanimated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withSpring, 
  withSequence, 
  withDelay, 
  runOnJS 
} from 'react-native-reanimated';

const { width, height } = Dimensions.get('window');

interface AnimatedAppSplashProps {
  children: React.ReactNode;
}

export const AnimatedAppSplash: React.FC<AnimatedAppSplashProps> = ({ children }) => {
  const [isAnimationComplete, setIsAnimationComplete] = useState(false);

  // Animation values
  const logoScale = useSharedValue(0);
  const logoOpacity = useSharedValue(0);
  const bgScale = useSharedValue(1);
  const bgOpacity = useSharedValue(1);
  const contentOpacity = useSharedValue(0);

  useEffect(() => {
    // 1. Spring in the logo
    logoOpacity.value = withTiming(1, { duration: 400 });
    logoScale.value = withSequence(
      withSpring(1.1, { damping: 10, stiffness: 100 }), // Overshoot
      withSpring(1.0, { damping: 15, stiffness: 150 }), // Settle
      withDelay(400, withTiming(1.05, { duration: 400 })), // Gentle Pulse up
      withTiming(1.0, { duration: 400 }), // Gentle Pulse down
      withDelay(200, withTiming(0, { duration: 400 })) // Zoom out to disappear
    );

    // 2. Expand/Fade Background after logo is done
    bgScale.value = withDelay(1800, withTiming(10, { duration: 600 }));
    bgOpacity.value = withDelay(1800, withTiming(0, { duration: 600 }));

    // 3. Reveal Content
    contentOpacity.value = withDelay(1800, withTiming(1, { duration: 500 }));

    // 4. Cleanup overlay
    setTimeout(() => {
      setIsAnimationComplete(true);
    }, 2400); // Remove from DOM after all animations complete
  }, []);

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
            <Reanimated.Text style={styles.logoText}>
              Needs<Reanimated.Text style={styles.logoHighlight1}>2</Reanimated.Text><Reanimated.Text style={styles.logoHighlight2}>U</Reanimated.Text>
            </Reanimated.Text>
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
    backgroundColor: '#063970', // Brand Navy Blue
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  logoContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2ea01b',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 10,
  },
  logoText: {
    fontSize: 56,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -1,
  },
  logoHighlight1: {
    color: '#2ea01b', // Brand Green
  },
  logoHighlight2: {
    color: '#612e9b', // Brand Purple (optional if you want 3 colors) or keep green/white
  },
});

export default AnimatedAppSplash;
