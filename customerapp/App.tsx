/// <reference path="./nativewind-env.d.ts" />
import 'react-native-gesture-handler';
import React from 'react';
import * as ReactNative from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, Inter_900Black } from '@expo-google-fonts/inter';
// Services page hero carousel display fonts — one distinctive condensed
// display face per category group, per the hero carousel's typography
// spec. Not every family has a true 900/Black weight or an italic variant
// (Chakra Petch tops out at 700 Bold, Teko at 700 Bold with no italic at
// all, Bebas Neue only ships one weight since it's already an inherently
// bold display face by design) — those categories use the closest real
// weight/style available instead of one that doesn't exist.
import { BarlowCondensed_900Black_Italic } from '@expo-google-fonts/barlow-condensed';
import { ChakraPetch_700Bold_Italic } from '@expo-google-fonts/chakra-petch';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { Teko_700Bold } from '@expo-google-fonts/teko';
import { PlusJakartaSans_500Medium, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import AppNavigator from './src/navigation/AppNavigator';
import AnimatedAppSplash from './src/components/AnimatedAppSplash';
import AppOpeningVideo from './src/components/AppOpeningVideo';
import ErrorBoundary from './src/components/ErrorBoundary';
import { useStore } from './src/store/useStore';
import { setCrashUser } from './src/lib/crashReporting';
import { standardTextStyle, originalTextStyle, KeepOriginalText } from './src/lib/typography';

// Belt-and-suspenders alongside app.json's top-level "backgroundColor" (which
// expo-system-ui's config plugin bakes into the native root view/window theme
// at build time — the actual fix for the pre-splash black flash on Android
// 12+, since that OS-level flash happens before any JS runs at all and
// nothing here can touch it in time). This JS-side call just makes sure the
// root view's background stays white for any later runtime reveal too
// (e.g. a navigation transition briefly exposing the view underneath).
SystemUI.setBackgroundColorAsync('#ffffff').catch(() => {});

// The native splash (app.json's expo-splash-screen plugin config) auto-hides
// the instant the native view is ready — which, in a release/APK build, can
// be well BEFORE the JS bundle has actually started rendering anything
// (Hermes bytecode load + first render takes noticeably longer than in a
// dev client where the bundle is often already warm). Nothing in this file
// ever called this before, so that gap showed as a jarring flash: native
// splash → blank/white flash → this file's own preFontSplash view (visually
// identical, but a separate paint) → real content. preventAutoHideAsync()
// keeps the native splash up through that whole gap instead, so hideAsync()
// below can hand off directly to real content with nothing in between.
// Must be called at module load, before the app itself get a chance to
// render — calling it later (e.g. inside App()) is too late on some devices,
// since the native splash may have already started auto-hiding by then.
SplashScreen.preventAutoHideAsync().catch(() => {});

// Apply Inter as the default font for every Text/TextInput in the app,
// per the typography spec (Inter is the primary UI/content font; System
// is only the RN fallback until Inter registers). Was Montserrat — swapped
// wholesale to match the spec's font family hierarchy.
//
// The previous approach here — `Text.defaultProps.style = [...]` — is a
// silent no-op: `Text`/`TextInput` are plain function components in modern
// React Native (confirmed by reading RN's own Text.js — it never reads
// `.defaultProps`), and React 19 removed defaultProps support for function
// components entirely. So no screen in the app has ever actually gotten
// the intended default font that way; every bare <Text> falls back to
// whichever font the OS/device renders for an unspecified fontFamily —
// invisible on a stock device (defaults to a plain sans-serif that looks
// "fine"), but very visible as a wrong decorative font on any device with
// a custom system font/theme applied.
//
// This patches the *exported* `Text`/`TextInput` on the shared
// `react-native` module object instead. Every other file's
// `import { Text } from 'react-native'` compiles (via Babel's CJS interop)
// to a live property read (`_reactNative.Text`) at render time, not a
// value captured at import time — so overwriting the property here, before
// anything actually renders, is what every screen's <Text> resolves to.
// react-native's real exports (see further down for why `require`), and
// the Text and TextInput it had before this file replaced them. They are
// remembered outside this file: when the app reloads this file while
// running, react-native has already been changed, and reading Text from it
// again would wrap the replacement inside itself.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const realReactNative = require('react-native');
const originals: { Text: any; TextInput: any } =
  (globalThis as any).__needs2uOriginalText ||
  ((globalThis as any).__needs2uOriginalText = { Text: realReactNative.Text, TextInput: realReactNative.TextInput });
const OriginalText = originals.Text;
const OriginalTextInput = originals.TextInput;

// Text does not follow the phone's own text settings. The "Font size"
// setting is ignored, so every screen is drawn at the sizes it was
// designed with, the same on every phone; and the typeface is always
// Inter (below), never the phone's font. A screen that should grow with
// the phone's setting can still pass allowFontScaling itself.
const FOLLOW_PHONE_FONT_SIZE = false;

// Every Text and TextInput is drawn in Inter, at the weight, size floor and
// spacing set out in src/lib/typography.ts (see that file for why).
const PatchedText = React.forwardRef<any, any>((props, ref) => {
  // A section wrapped in KeepOriginalText is drawn the way it used to be.
  const keepOriginal = React.useContext(KeepOriginalText);
  return <OriginalText ref={ref} allowFontScaling={FOLLOW_PHONE_FONT_SIZE} {...props} style={keepOriginal ? originalTextStyle(props.style) : standardTextStyle(props.style)} />;
});
PatchedText.displayName = 'Text';

const PatchedTextInput = React.forwardRef<any, any>((props, ref) => {
  const keepOriginal = React.useContext(KeepOriginalText);
  return <OriginalTextInput ref={ref} allowFontScaling={FOLLOW_PHONE_FONT_SIZE} {...props} style={keepOriginal ? originalTextStyle(props.style) : standardTextStyle(props.style)} />;
});
PatchedTextInput.displayName = 'TextInput';

// react-native's own index.js exports these as `get Text() {...}` accessors
// (for lazy module loading), not plain writable properties — a direct
// assignment (`ReactNative.Text = ...`) throws "Cannot assign to property
// 'Text' which has only a getter". Object.defineProperty redefines the
// property outright instead of writing through the existing accessor,
// which works because object-literal getters default to configurable:true.
//
// It has to be done on react-native's real exports, which is what every
// screen's `_reactNative.Text` reads. `import * as ReactNative` above is not
// that object: the bundler hands this file a copy of it, so replacing Text
// on the copy alone changed nothing anywhere else, and every screen kept
// drawing with the plain Text in the phone's own font. `require` returns
// the real one.
// Code that reaches for TextInput.State (focus handling) still finds it.
(PatchedTextInput as any).State = (OriginalTextInput as any).State;
for (const target of [realReactNative, ReactNative]) {
  for (const [name, value] of [['Text', PatchedText], ['TextInput', PatchedTextInput]] as const) {
    try {
      Object.defineProperty(target, name, { value, configurable: true, writable: true, enumerable: true });
    } catch {
      // This file's own copy cannot be changed again after a reload while
      // the app is running. Screens read the real exports, set just above.
    }
  }
}

export default function App() {
  // ⚠️ BOOT-BLOCKING FONT LIST — KEEP THIS INTER-ONLY. ⚠️
  // This useFonts call gates the ENTIRE app's first render (see the
  // fontsLoaded check below) — it exists only because the global Text/
  // TextInput patch above hardcodes 'Inter_400Regular'. This happened
  // TWICE already: first Inter itself had no timeout and could hang the
  // app forever (fixed below), then a *second* regression came from
  // adding 7 more display fonts to this SAME call for the hero carousel
  // feature — still not infinite thanks to the timeout, but it measurably
  // slowed down every single app boot for a feature only two screens use.
  // The fix both times was structural, not just "add a timeout": any font
  // that isn't used EVERYWHERE via the global patch does NOT belong in
  // this call, full stop — it goes in the separate non-blocking useFonts
  // call further down instead, no matter how tempting it is to add it
  // here "just this once".
  //
  // useFonts actually returns [loaded, error] — the error was previously
  // discarded, so a real native font-registration failure would be
  // invisible: `loaded` can still end up true (or the app can render before
  // we notice it's stuck false) with no signal anywhere that the font
  // never actually registered.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Inter_900Black,
  });

  // Non-blocking — does NOT gate the app's render below. The Services/Home
  // hero carousel display fonts are only used on two screens, so there's
  // no reason the whole app should ever wait on them: this call still
  // triggers them to load/register (Home/Services re-render automatically
  // and pick up the real font once it's ready), it just never delays
  // anything else. Add any future screen-specific font HERE, never above.
  useFonts({
    BarlowCondensed_900Black_Italic,
    ChakraPetch_700Bold_Italic,
    BebasNeue_400Regular,
    Teko_700Bold,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  // useFonts has no built-in timeout. On some devices/builds (reported: no
  // consistent device pattern, happens in both Expo Go and production)
  // font registration itself hangs and never resolves `loaded` OR `error`
  // — with the old unconditional `if (!fontsLoaded) return <fallback>`,
  // that left the ENTIRE app stuck on the pre-font logo screen forever,
  // with no way to recover short of reinstalling. A missing custom font
  // (silently falling back to the OS default, which is what RN does for
  // any unregistered fontFamily name — not a crash) is a far better
  // outcome than a permanently unusable app, so give up waiting after a
  // short cap and render anyway. Cut from 6s to 2s after the second
  // incident — Inter alone is a single small, already-cached local asset
  // (this gate is Inter-only now, see above), so it has no legitimate
  // reason to ever need more than a couple seconds; a shorter cap also
  // means any *future* regression here is capped at a much smaller
  // worst-case than before, by construction, rather than by remembering to
  // keep the list short.
  const [fontWaitTimedOut, setFontWaitTimedOut] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setFontWaitTimedOut(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  if (fontError) {
    console.error('[Font Load Error] Inter failed to load:', fontError);
  }

  const isReadyToShowContent = fontsLoaded || fontError || fontWaitTimedOut;

  // Also wait for the auth check to finish (AppNavigator triggers checkAuth()
  // on mount, which happens as soon as isReadyToShowContent flips true below
  // — independent of hideAsync, so there's no deadlock) before hiding the
  // native splash. Previously this only waited on fonts, so the native
  // splash handed off to AnimatedAppSplash's OWN logo — same image, its own
  // entrance/pulse/zoom-out animation, shown unconditionally on mount
  // regardless of whether auth was already resolved — which read as a
  // second, separate splash screen every time the app opened. Now the
  // native splash just stays up (no visible change, no second screen) until
  // real content is actually ready to show directly.
  const isAuthLoading = useStore((s) => s.isAuthLoading);
  const userId = useStore((s) => s.user?._id || s.user?.id);
  React.useEffect(() => {
    setCrashUser(userId);
  }, [userId]);
  const isFullyReady = isReadyToShowContent && !isAuthLoading;
  // The opening animation (AppOpeningVideo) now plays over all of this, so
  // the native splash hands over to it as soon as its first frame is up —
  // both are white, so there's no seam — and the app keeps loading
  // underneath while it plays.
  const [openingVisible, setOpeningVisible] = React.useState(false);
  const [openingDone, setOpeningDone] = React.useState(false);
  React.useEffect(() => {
    if (openingVisible || isFullyReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [openingVisible, isFullyReady]);
  const openingVideo = !openingDone && (
    <AppOpeningVideo
      appReady={isFullyReady}
      onVisible={() => setOpeningVisible(true)}
      onDone={() => setOpeningDone(true)}
    />
  );

  if (!fontsLoaded && !fontError && !fontWaitTimedOut) {
    // Was `return null` — a genuinely blank frame for however long font
    // registration takes, on every full reload (not just first install).
    // Same logo/background AnimatedAppSplash shows next, so there's no
    // visible flash/mismatch once fonts finish and that takes over.
    return (
      <ReactNative.View style={styles.root}>
        <ReactNative.View style={styles.preFontSplash}>
          <ReactNative.Image
            source={require('./assets/n2pics/logo-full-color.png')}
            style={styles.preFontLogo}
            resizeMode="contain"
          />
        </ReactNative.View>
        {openingVideo}
      </ReactNative.View>
    );
  }

  return (
    <ReactNative.View style={styles.root}>
      <SafeAreaProvider>
        <AnimatedAppSplash>
          <ErrorBoundary>
            <AppNavigator />
          </ErrorBoundary>
        </AnimatedAppSplash>
      </SafeAreaProvider>
      {openingVideo}
    </ReactNative.View>
  );
}

const styles = ReactNative.StyleSheet.create({
  root: {
    flex: 1,
  },
  preFontSplash: {
    flex: 1,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  preFontLogo: {
    width: 200,
    height: 200,
  },
});
