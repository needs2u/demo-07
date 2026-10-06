import React, { useEffect, useState } from 'react';
import { ScrollViewProps, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, {
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';

interface AutoScrollRowProps extends Omit<ScrollViewProps, 'onScroll'> {
  // Glide speed in points per second.
  speed?: number;
}

// How long the row stays still after the customer lets go of it.
const RESUME_AFTER_TOUCH_MS = 2000;

// A horizontal card row that glides continuously, like a ticker, and never
// reaches an end: the cards are laid out twice in a row, and the moment the
// first copy has fully scrolled past, the offset jumps back by exactly one
// copy's width — the screen looks identical at both offsets, so the jump is
// invisible. It can still be swiped by hand; gliding pauses while it is being
// touched and carries on from wherever it was left.
//
// The glide runs on the UI thread (Reanimated frame callback). Driving it
// from JS with a scrollTo call per frame stuttered, because every frame had
// to cross to the native side and wait its turn behind other JS work.
export const AutoScrollRow: React.FC<AutoScrollRowProps> = ({ speed = 30, children, ...scrollProps }) => {
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const [viewWidth, setViewWidth] = useState(0);
  const [setWidth, setSetWidth] = useState(0);
  const isFocused = useIsFocused();

  // Nothing to glide through when every card already fits on screen.
  const loops = setWidth > 0 && viewWidth > 0 && setWidth > viewWidth;

  const offset = useSharedValue(0);
  const touching = useSharedValue(false);
  const frameTime = useSharedValue(0);
  const resumeAt = useSharedValue(0);
  const loopWidth = useSharedValue(0);

  useEffect(() => {
    loopWidth.value = loops && isFocused ? setWidth : 0;
  }, [loops, isFocused, setWidth, loopWidth]);

  useFrameCallback((frame) => {
    frameTime.value = frame.timestamp;
    if (loopWidth.value <= 0 || touching.value || frame.timestamp < resumeAt.value) return;
    const elapsed = Math.min(frame.timeSincePreviousFrame ?? 16, 100);
    let next = offset.value + (speed * elapsed) / 1000;
    if (next >= loopWidth.value) next -= loopWidth.value;
    offset.value = next;
    scrollTo(scrollRef, next, 0, false);
  });

  const onScroll = useAnimatedScrollHandler({
    onBeginDrag: () => {
      touching.value = true;
    },
    onEndDrag: () => {
      touching.value = false;
      resumeAt.value = frameTime.value + RESUME_AFTER_TOUCH_MS;
    },
    onScroll: (e) => {
      // Only a hand-driven scroll moves the remembered position; the glide's
      // own scrollTo calls already know where they are.
      if (touching.value || frameTime.value < resumeAt.value) {
        const x = e.contentOffset.x;
        offset.value = loopWidth.value > 0 && x >= loopWidth.value ? x - loopWidth.value : x;
      }
    },
  });

  return (
    <Animated.ScrollView
      {...scrollProps}
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={onScroll}
      onLayout={(e) => {
        setViewWidth(e.nativeEvent.layout.width);
        scrollProps.onLayout?.(e);
      }}
    >
      <View style={{ flexDirection: 'row' }} onLayout={(e) => setSetWidth(e.nativeEvent.layout.width)}>
        {children}
      </View>
      {loops && <View style={{ flexDirection: 'row' }}>{children}</View>}
    </Animated.ScrollView>
  );
};

export default AutoScrollRow;
