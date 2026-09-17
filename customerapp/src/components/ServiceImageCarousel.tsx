import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { Image } from 'expo-image';

export interface ServiceBannerSlide {
  id: string;
  image: any;
  onPress?: () => void;
}

interface Props {
  slides: ServiceBannerSlide[];
  width: number;
  height: number;
  intervalMs?: number;
  // 'contain' (default) never crops but leaves letterbox gaps whenever the
  // box ratio doesn't exactly match the image — fine for a box sized to
  // match its images' real ratio. 'cover' always fills the box edge to
  // edge with no gaps, at the cost of cropping whatever doesn't fit — use
  // it when the box is deliberately a different (usually taller) ratio
  // than the source images.
  contentFit?: 'cover' | 'contain';
  showDots?: boolean;
  // Optional per-slide content (eyebrow/headline/CTA, etc.) rendered
  // absolutely-positioned on top of the image, inside the same tappable
  // card. Left entirely up to the caller — this component only provides
  // the sizing/positioning box, not any text styling, so callers with very
  // different content (a plain image banner vs. a rich text hero) don't
  // fight each other's assumptions.
  renderOverlay?: (slide: ServiceBannerSlide) => React.ReactNode;
}

// Auto-advancing, swipeable image banner.
//
// Previously drove the auto-advance with a JS Animated.Value + a listener
// that manually called scrollTo(..., animated: false) on every frame, to
// get a custom (slow, eased) transition duration — scrollTo's native
// `animated: true` has no controllable duration. That approach fights the
// platform's own scroll animation from the JS thread on every tick, which
// is exactly what read as "stuck"/not smooth: any JS thread hiccup drops a
// frame's worth of scrollTo calls, visibly stuttering. Switched to just
// calling the native `scrollTo({ animated: true })` directly — no custom
// duration/easing control, but genuinely smooth since the whole animation
// now runs on the native side, not fighting it from JS every frame.
export const ServiceImageCarousel: React.FC<Props> = ({ slides, width, height, intervalMs = 3800, contentFit = 'contain', showDots = true, renderOverlay }) => {
  const scrollRef = useRef<ScrollView>(null);
  const indexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // A trailing clone of the first slide lets the auto-advance always move
  // forward by exactly one card — including the "wrap" step, which lands on
  // this clone (visually identical to slide 0) and is then silently reset
  // to the real slide 0 with no animation. Without this, wrapping via
  // `(index + 1) % length` back to 0 made the ScrollView animate backward
  // across the entire strip to reach x=0, which read as the carousel
  // reversing through every slide instead of looping forward.
  const loopSlides = slides.length > 1 ? [...slides, { ...slides[0], id: `${slides[0].id}__loop-clone` }] : slides;
  const isLooping = loopSlides.length !== slides.length;

  const restartTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (loopSlides.length <= 1) return;
    timerRef.current = setInterval(() => {
      const next = indexRef.current + 1;
      indexRef.current = next;
      scrollRef.current?.scrollTo({ x: next * width, animated: true });
    }, intervalMs);
  };

  useEffect(() => {
    restartTimer();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides.length, intervalMs, width]);

  const handleScrollBeginDrag = () => {
    // A manual drag starting mid-auto-advance shouldn't have to fight a
    // competing programmatic scrollTo from the next timer tick.
    if (timerRef.current) clearInterval(timerRef.current);
  };

  // onMomentumScrollEnd fires after ANY animated scroll finishes — both a
  // user swipe's momentum and a programmatic scrollTo({animated:true}) — so
  // this one handler covers both without needing to distinguish them.
  const handleMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    let newIndex = Math.round(e.nativeEvent.contentOffset.x / width);
    // Landed on the trailing clone — snap back to the real first slide
    // instantly (identical image, so the snap is invisible) instead of
    // ever animating backward.
    if (isLooping && newIndex === loopSlides.length - 1) {
      newIndex = 0;
      scrollRef.current?.scrollTo({ x: 0, animated: false });
    }
    indexRef.current = newIndex;
    setActiveIndex(newIndex % slides.length);
    restartTimer();
  };

  // onMomentumScrollEnd is NOT guaranteed to fire — a slow, deliberate drag
  // released with little/no velocity produces no momentum for it to "end",
  // so on some platforms it never fires at all. Without this fallback the
  // auto-advance timer stayed cleared forever after exactly that kind of
  // swipe (cleared in handleScrollBeginDrag, never restarted since its
  // matching end handler never ran) — restarting it here, even with a
  // possibly-stale indexRef, is still better than the carousel going
  // permanently static; a subsequent swipe's momentum (if it fires) or the
  // next auto-advance tick self-corrects the index from the real scroll
  // position.
  const handleScrollEndDrag = () => {
    restartTimer();
  };

  if (slides.length === 0) return null;

  return (
    <View>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        style={{ width, height }}
      >
        {loopSlides.map((slide, i) => (
          <TouchableOpacity
            key={`${slide.id}-${i}`}
            activeOpacity={0.92}
            onPress={slide.onPress}
            // overflow: 'hidden' on the wrapping View (not the Image's own
            // borderRadius) is what actually clips reliably on Android —
            // borderRadius applied directly to an <Image> can fail to clip
            // there, which looked like the corners/edges being cut wrong.
            style={[styles.slide, { width, height }]}
          >
            <Image
              source={slide.image}
              style={{ width, height }}
              contentFit={contentFit}
              transition={0}
            />
            {renderOverlay ? (
              <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
                {renderOverlay(slide)}
              </View>
            ) : null}
          </TouchableOpacity>
        ))}
      </ScrollView>

      {showDots && slides.length > 1 && (
        <View style={styles.dotsRow}>
          {slides.map((slide, i) => (
            <View
              key={slide.id}
              style={[styles.dot, i === activeIndex ? styles.dotActive : styles.dotInactive]}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  slide: {
    overflow: 'hidden',
    borderRadius: 24,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 18,
    backgroundColor: '#083281',
  },
  dotInactive: {
    width: 6,
    backgroundColor: '#CBD5E1',
  },
});

export default ServiceImageCarousel;
