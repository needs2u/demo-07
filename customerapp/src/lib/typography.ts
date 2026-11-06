import { createContext } from 'react';
import { StyleSheet, StyleProp, TextStyle } from 'react-native';

// One typeface, used properly, for every piece of text in the app.
//
// Follows docs/typography-complete-report: Inter throughout; sizes no
// smaller than the report's "micro caption" (9); letter-spacing kept within
// its tracking range. Weights follow the Help & Support page, which the
// owner picked as the model: regular for body text, medium for section
// names, headings and sub-headings.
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
// titles), so the requested weight is not honoured literally: see below.

// The model is the Help & Support page. It has two kinds of text:
//
//   Heading      "Frequently Asked Questions"           Inter Medium, 19, #111827
//   Inside text  "How do I book a helper on Needs2U?"   Inter Regular
//
// Every page follows it. A screen does not say "this is a heading"; it says
// how heavy and how big, so that is what is read:
//   - asked for 600 or heavier, at 15 or larger  -> a heading: Medium
//   - asked for exactly 500                      -> Medium, as written
//   - everything else                            -> inside text: Regular
// Nothing is drawn in semi-bold or bold.
const REGULAR = 'Inter_400Regular';
const MEDIUM = 'Inter_500Medium';
const HEADING_MIN_SIZE = 15;

// Headings and section titles written between these sizes are all drawn at
// the Help page's heading size, so section titles match from page to page.
const SECTION_TITLE_FROM = 16;
const SECTION_TITLE_TO = 20;
const SECTION_TITLE_SIZE = 19;

// Titles written in a near-black colour are drawn in the Help page's heading
// colour. Any other colour (white on a button, a brand or status colour) is
// left alone.
const HEADING_COLOR = '#111827';

// Is this one of the near-black colours used for ordinary titles? Read from
// the colour itself, however it is written (#0f172a, rgb(15, 23, 42),
// rgba(...)), so it does not depend on a list of names.
const isDarkTextColor = (color: unknown): boolean => {
  if (typeof color !== 'string') return false;
  const text = color.trim().toLowerCase();
  if (text === 'black') return true;
  let rgb: number[] | null = null;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text);
  if (hex) {
    const digits = hex[1].length === 3 ? hex[1].split('').map((c) => c + c).join('') : hex[1];
    rgb = [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16));
  } else {
    const parts = /^rgba?\(([^)]+)\)$/.exec(text);
    if (parts) {
      const numbers = parts[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      // A see-through colour is a tint, not title text.
      if (numbers.length >= 4 && numbers[3] < 0.9) return false;
      if (numbers.length >= 3 && numbers.slice(0, 3).every(Number.isFinite)) rgb = numbers.slice(0, 3);
    }
  }
  // Slate-800 (#1e293b) is the lightest of the title colours in use.
  return !!rgb && rgb[0] <= 45 && rgb[1] <= 55 && rgb[2] <= 75;
};

const WEIGHT_WORDS: Record<string, number> = { normal: 400, bold: 700 };

const weightOf = (weight: unknown): number => {
  const asNumber = typeof weight === 'number' ? weight : WEIGHT_WORDS[String(weight)] ?? Number(weight);
  return Number.isFinite(asNumber) && asNumber > 0 ? asNumber : 400;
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
// The icon sets of @expo/vector-icons are kept because an icon is a character
// in its own font: Inter has no such character, so the phone would draw a
// placeholder box instead of the icon (the Rentals screens use these).
const KEPT_FAMILIES = new Set([
  'monospace',
  'anticon', 'entypo', 'evilicons', 'feather', 'FontAwesome', 'Fontisto', 'foundation',
  'ionicons', 'material', 'material-community', 'octicons', 'simple-line-icons', 'zocial',
]);

// The style to draw a <Text> or <TextInput> with: the screen's own style,
// with the typeface, weight, size floor and spacing brought to the standard.
export const standardTextStyle = (style: StyleProp<TextStyle>): StyleProp<TextStyle> => {
  const flat = (StyleSheet.flatten(style) || {}) as TextStyle;
  if (flat.fontFamily && KEPT_FAMILIES.has(flat.fontFamily)) return style;

  const weight = weightOf(flat.fontWeight);
  const size = typeof flat.fontSize === 'number' ? flat.fontSize : undefined;
  // A heading is heavy and reasonably large. With no size given the text is
  // at the default body size, so it is inside text.
  const isHeading = weight >= 600 && size !== undefined && size >= HEADING_MIN_SIZE;

  const fixes: any = {
    fontFamily: isHeading || weight === 500 ? MEDIUM : REGULAR,
    // The file chosen above already has the weight; asking for more on top
    // is what produced the artificial bold.
    fontWeight: 'normal',
    // Inter has no italic file loaded, and a slanted imitation looks wrong.
    fontStyle: 'normal',
  };

  if (size !== undefined && size < MIN_FONT_SIZE) fixes.fontSize = MIN_FONT_SIZE;
  // Size and colour are only brought into line for ordinary dark titles.
  // A heavy label in white or in a brand or status colour (a button, a
  // price, a badge) keeps the size and colour it was given.
  const isTitleText = isHeading && (flat.color === undefined || isDarkTextColor(flat.color));
  if (isTitleText && weight >= 700 && size! >= SECTION_TITLE_FROM && size! <= SECTION_TITLE_TO) fixes.fontSize = SECTION_TITLE_SIZE;
  if (isTitleText && flat.color !== undefined) fixes.color = HEADING_COLOR;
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
