import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { KeepOriginalText } from '../lib/typography';

export interface HomeHeroSlide {
  id: string | number;
  title: string;
  subtitle: string;
  // Branded photo with an empty backdrop on one side and the subject on
  // the other — title/subtitle sit over the empty side. `imageFit`
  // defaults to 'cover' (full-bleed photo); the one non-photo slide
  // (the original greeting illustration) passes 'contain' instead, in
  // which case `backgroundColor` fills the rest of the card (a small
  // icon-style illustration has no photo content of its own to fill it).
  image: any;
  imageFit?: 'cover' | 'contain';
  backgroundColor?: string;
  titleColor: string;
  subtitleColor?: string;
  // Distinctive per-category display font for the title — matches the
  // Services page hero carousel's headline fonts. Falls back to the app's
  // default (Inter, via the global Text patch) when not provided.
  titleFontFamily?: string;
  catId?: string;
  placeholder?: string;
}

interface HomeHeroSliderProps {
  slides: HomeHeroSlide[];
  onSlidePress?: (catId: string) => void;
  onActiveSlideChange?: (slide: HomeHeroSlide) => void;
  intervalMs?: number;
  // Rendered on top of the sliding photo, above the title/subtitle — the
  // location/cart row now lives here instead of on its own separate solid
  // background above the hero, so the photo is the backdrop for that row
  // too, not just the title/subtitle beneath it. A render-prop (given the
  // active slide) rather than a pre-rendered node — HomeHeroSlider already
  // tracks the active slide in its own local state, so this lets a caller
  // that needs per-slide data (e.g. the active slide's theme colors) read
  // it straight from here instead of having to mirror the active slide in
  // its OWN state just to pass it down, which would force that caller's
  // entire (often much larger) component to re-render on every slide
  // change instead of just this card.
  headerContent?: (slide: HomeHeroSlide) => React.ReactNode;
  // Safe-area top inset (notch/status bar height) — when this hero is the
  // very first thing on screen (no separate status-bar-colored spacer
  // above it), the card grows by this amount and the header/content shift
  // down by the same amount, so the photo extends genuinely behind the
  // notch/status bar instead of stopping right below it.
  topInset?: number;
}

// Self-contained sliding hero card — owns its own auto-advance timer and
// index, taking real slide data + a navigation callback as props rather
// than hardcoding its own.
export const HomeHeroSlider: React.FC<HomeHeroSliderProps> = ({ slides, onSlidePress, onActiveSlideChange, intervalMs = 1800, headerContent, topInset = 0 }) => {
  const { width: windowWidth } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const restartTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (slides.length <= 1) return;
    timerRef.current = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, intervalMs);
  };

  useEffect(() => {
    restartTimer();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides.length, intervalMs]);

  // Auto-advance can outrun a slower re-fetch of `slides` — guard against
  // a stale index pointing past the end.
  const safeIndex = Math.min(index, Math.max(slides.length - 1, 0));
  const slide = slides[safeIndex];

  useEffect(() => {
    if (slide) onActiveSlideChange?.(slide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide]);

  if (slides.length === 0) return null;

  // Tall enough for the picture's shape, and never shorter than the header
  // row and title need below the status bar.
  const heroHeight = Math.max(200 + topInset, Math.min(HERO_MAX_HEIGHT, Math.round(windowWidth / HERO_IMAGE_RATIO)));

  return (
    // The hero keeps its text as it was before the app-wide typography
    // standard: its title, and the location and search row laid over it.
    <KeepOriginalText.Provider value={true}>
    <View style={styles.container}>
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => slide.catId && onSlidePress?.(slide.catId)}
        style={[styles.card, { height: heroHeight, backgroundColor: slide.backgroundColor }]}
      >
        {/* No padding at this level — the image is the only thing in this
            layer, so it's guaranteed genuinely edge-to-edge across the
            whole card, not inset by whatever padding the text below it
            needs. Header/text content get their own separately-padded
            layers on top. */}
        {slide.imageFit === 'contain' ? (
          // A small icon-style illustration, not a full-bleed photo — sized
          // and positioned like an accent graphic (bottom-right corner),
          // not stretched to fill the whole (now much taller) card.
          <Image
            source={slide.image}
            style={styles.illustration}
            contentFit="contain"
            contentPosition="bottom right"
          />
        ) : (
          // The card is the same shape as the pictures (3:2, see heroHeight), so
          // the picture fills it edge to edge with nothing cut off and no gap
          // around it. A picture of another shape is filled and trimmed evenly.
          <Image
            source={slide.image}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition="center"
          />
        )}

        {headerContent ? <View style={[styles.header, { paddingTop: 14 + topInset }]}>{headerContent(slide)}</View> : null}

        <View style={[styles.content, { top: (headerContent ? 68 : 16) + topInset }]}>
          <Text
            style={[
              styles.title,
              { color: slide.titleColor },
              // Same custom-font + uppercase treatment as the Services page
              // hero headlines, applied on top of the existing title text
              // as-is (not rewording it — uppercase here is purely a
              // display transform, the underlying `slide.title` string is
              // untouched).
              // fontWeight explicitly cleared here — styles.title's '800'
              // was fighting each custom font file's own baked-in weight
              // (900/700/400/700 depending on category), which is exactly
              // what made the thickness not match Services' headlines
              // (which never set a numeric fontWeight alongside their
              // custom font, for the same reason).
              slide.titleFontFamily ? { fontFamily: slide.titleFontFamily, textTransform: 'uppercase', fontWeight: undefined } : null,
              // The italic cut's letterforms/spacing were kept as-is (see
              // HomeScreen.tsx's comment on PHOTO_HERO_SLIDES — swapping to
              // the upright cut of these fonts changed the look, not just
              // the slant), but the slide was asked to read straight, not
              // leaning right. This counter-shears the rendered text back
              // toward vertical instead of switching font files. -10deg is
              // an estimate for these two families' italic angle — I can't
              // preview the actual render, so it may need a small nudge
              // (try -8 to -14) once you see it on device.
              slide.titleFontFamily?.includes('_Italic') ? { transform: [{ skewX: '-10deg' }] } : null,
            ]}
          >
            {slide.title}
          </Text>
          {/* The title only: the line that used to sit under it is not shown. */}
        </View>
      </TouchableOpacity>
    </View>
    </KeepOriginalText.Provider>
  );
};

// The hero pictures are 3:2 (for example 1536 x 1024). The hero is given
// that same shape, so each picture fits it exactly on any phone width.
const HERO_IMAGE_RATIO = 3 / 2;
// On a tablet a 3:2 hero would take over the screen, so it stops here.
const HERO_MAX_HEIGHT = 340;

const styles = StyleSheet.create({
  // No bottom margin — the search bar sits right at (and slightly
  // overlaps) this card's bottom edge, not below a gap.
  container: { marginBottom: 0 },
  card: {
    // Base height — actual height is 300 + topInset (see inline style),
    // taller than the original title/subtitle-only version to also fit
    // the location/cart row above them.
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  header: { paddingHorizontal: 20 },
  illustration: { position: 'absolute', right: 0, bottom: 24, width: 190, height: 190 },
  // Base top offset — actual value is 100 + topInset (see inline style),
  // pushed down from the original top:20 to clear the header row now
  // sitting above it on the same photo.
  content: { position: 'absolute', left: 20, right: '42%' },
  title: { fontSize: 21, fontWeight: '800', lineHeight: 26 },
});

export default HomeHeroSlider;
