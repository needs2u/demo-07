import { createContext } from 'react';
import { StyleSheet, StyleProp, TextStyle } from 'react-native';

// One typeface, used properly, for every piece of text in the app.
//
// Follows docs/typography-complete-report: Inter throughout; regular (400)
// for body text, medium (500) for emphasis, semi-bold (600) for labels and
// headings, bold (700) only for the few places that need real impact; sizes
// no smaller than the report's "micro caption" (9); letter-spacing kept
// within its tracking range.
//
// Why this exists. Every <Text> used to be given the single file
// 'Inter_400Regular' with whatever fontWeight the screen asked for laid on
// top. A font file has one weight, so the phone either smeared the regular
// letters thicker to imitate bold (Android) or dropped Inter for the system
// font (iOS). That is what made text look heavy and dark, and it meant the
// app was partly in the system font. The medium, semi-bold and bold Inter
// files were loaded all along and never used. Here the weight a screen asks
// for picks the matching Inter file, and no artificial weight is added.
//
// Screens were written with very heavy weights (800 and 900 on ordinary
// titles), so each requested weight is also stepped down to the report's
// calmer scale rather than honoured literally.

// Requested weight -> the Inter file to draw it with.
const FACES: [number, string][] = [
  [400, 'Inter_400Regular'], // 100-400: body text
  [600, 'Inter_500Medium'], // 500-600: emphasis, buttons, field labels
  [800, 'Inter_600SemiBold'], // 700-800: headings, card titles
  [900, 'Inter_700Bold'], // 900: totals and the largest titles
];

const WEIGHT_WORDS: Record<string, number> = { normal: 400, bold: 700 };

const faceFor = (weight: unknown): string => {
  const asNumber = typeof weight === 'number' ? weight : WEIGHT_WORDS[String(weight)] ?? Number(weight);
  const value = Number.isFinite(asNumber) && asNumber > 0 ? asNumber : 400;
  return (FACES.find(([upTo]) => value <= upTo) || FACES[FACES.length - 1])[1];
};

// The report's smallest size, "micro caption": 9-10.
const MIN_FONT_SIZE = 9;
// Tracking, as a share of the font size: at most +10% (capital overlines),
// at least -3% (large headings).
const MAX_TRACKING = 0.1;
const MIN_TRACKING = -0.03;
// A line is never shorter than this multiple of its font size, or letters
// with tails and accents get clipped.
const MIN_LINE_HEIGHT = 1.15;

// Fonts a screen may still ask for by name. Everything else, including the
// phone's own font and the display fonts some banners used, becomes Inter.
const KEPT_FAMILIES = new Set(['monospace']);

// The style to draw a <Text> or <TextInput> with: the screen's own style,
// with the typeface, weight, size floor and spacing brought to the standard.
export const standardTextStyle = (style: StyleProp<TextStyle>): StyleProp<TextStyle> => {
  const flat = (StyleSheet.flatten(style) || {}) as TextStyle;
  if (flat.fontFamily && KEPT_FAMILIES.has(flat.fontFamily)) return style;

  const fixes: TextStyle = {
    fontFamily: faceFor(flat.fontWeight),
    // The file chosen above already has the weight; asking for more on top
    // is what produced the artificial bold.
    fontWeight: 'normal',
    // Inter has no italic file loaded, and a slanted imitation looks wrong.
    fontStyle: 'normal',
  };

  const size = typeof flat.fontSize === 'number' ? flat.fontSize : undefined;
  if (size !== undefined && size < MIN_FONT_SIZE) fixes.fontSize = MIN_FONT_SIZE;
  const finalSize = fixes.fontSize ?? size;

  if (finalSize !== undefined) {
    if (typeof flat.letterSpacing === 'number') {
      const max = finalSize * MAX_TRACKING;
      const min = finalSize * MIN_TRACKING;
      if (flat.letterSpacing > max) fixes.letterSpacing = max;
      else if (flat.letterSpacing < min) fixes.letterSpacing = min;
    }
    if (typeof flat.lineHeight === 'number' && flat.lineHeight < finalSize * MIN_LINE_HEIGHT) {
      fixes.lineHeight = Math.ceil(finalSize * MIN_LINE_HEIGHT);
    }
  }

  return [style, fixes];
};

// A part of a screen can opt out and keep its text exactly as it was drawn
// before this standard existed: wrap it in
//   <KeepOriginalText.Provider value={true}> ... </KeepOriginalText.Provider>
// (The Home screen's hero does this, at the owner's request.)
export const KeepOriginalText = createContext(false);

// How text was drawn before: the regular Inter file, with the screen's own
// style, weight included, laid on top.
export const originalTextStyle = (style: StyleProp<TextStyle>): StyleProp<TextStyle> => [{ fontFamily: 'Inter_400Regular' }, style];
