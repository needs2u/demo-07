/// <reference path="./nativewind-env.d.ts" />
import 'react-native-gesture-handler';
import React from 'react';
import * as ReactNative from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold, Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat';
import AppNavigator from './src/navigation/AppNavigator';
import AnimatedAppSplash from './src/components/AnimatedAppSplash';

// Apply Montserrat as the default font for every Text/TextInput in the app.
//
// The previous approach here — `Text.defaultProps.style = [...]` — is a
// silent no-op: `Text`/`TextInput` are plain function components in modern
// React Native (confirmed by reading RN's own Text.js — it never reads
// `.defaultProps`), and React 19 removed defaultProps support for function
// components entirely. So no screen in the app has ever actually gotten
// Montserrat by default; every bare <Text> has been falling back to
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
const OriginalText = ReactNative.Text;
const OriginalTextInput = ReactNative.TextInput;

const PatchedText = React.forwardRef<any, any>((props, ref) => (
  <OriginalText ref={ref} {...props} style={[{ fontFamily: 'Montserrat_400Regular' }, props.style]} />
));
PatchedText.displayName = 'Text';

const PatchedTextInput = React.forwardRef<any, any>((props, ref) => (
  <OriginalTextInput ref={ref} {...props} style={[{ fontFamily: 'Montserrat_400Regular' }, props.style]} />
));
PatchedTextInput.displayName = 'TextInput';

// react-native's own index.js exports these as `get Text() {...}` accessors
// (for lazy module loading), not plain writable properties — a direct
// assignment (`ReactNative.Text = ...`) throws "Cannot assign to property
// 'Text' which has only a getter". Object.defineProperty redefines the
// property outright instead of writing through the existing accessor,
// which works because object-literal getters default to configurable:true.
Object.defineProperty(ReactNative, 'Text', { value: PatchedText, configurable: true, writable: true });
Object.defineProperty(ReactNative, 'TextInput', { value: PatchedTextInput, configurable: true, writable: true });

export default function App() {
  // useFonts actually returns [loaded, error] — the error was previously
  // discarded, so a real native font-registration failure would be
  // invisible: `loaded` can still end up true (or the app can render before
  // we notice it's stuck false) with no signal anywhere that Montserrat
  // never actually registered.
  const [fontsLoaded, fontError] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
  });

  if (fontError) {
    console.error('[Font Load Error] Montserrat failed to load:', fontError);
  }

  if (!fontsLoaded) {
    // Was `return null` — a genuinely blank frame for however long font
    // registration takes, on every full reload (not just first install).
    // Same logo/background AnimatedAppSplash shows next, so there's no
    // visible flash/mismatch once fonts finish and that takes over.
    return (
      <ReactNative.View style={styles.preFontSplash}>
        <ReactNative.Image
          source={require('./assets/n2pics/logo-full-color.png')}
          style={styles.preFontLogo}
          resizeMode="contain"
        />
      </ReactNative.View>
    );
  }

  return (
    <SafeAreaProvider>
      <AnimatedAppSplash>
        <AppNavigator />
      </AnimatedAppSplash>
    </SafeAreaProvider>
  );
}

const styles = ReactNative.StyleSheet.create({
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
