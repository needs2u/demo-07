/// <reference path="./nativewind-env.d.ts" />
import 'react-native-gesture-handler';
import React from 'react';
import { Text, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold, Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat';
import AppNavigator from './src/navigation/AppNavigator';
import AnimatedAppSplash from './src/components/AnimatedAppSplash';

// Apply Montserrat as the default font for every Text/TextInput in the app.
(Text as any).defaultProps = (Text as any).defaultProps || {};
(Text as any).defaultProps.style = [{ fontFamily: 'Montserrat_400Regular' }, (Text as any).defaultProps.style];
(TextInput as any).defaultProps = (TextInput as any).defaultProps || {};
(TextInput as any).defaultProps.style = [{ fontFamily: 'Montserrat_400Regular' }, (TextInput as any).defaultProps.style];

export default function App() {
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AnimatedAppSplash>
        <AppNavigator />
      </AnimatedAppSplash>
    </SafeAreaProvider>
  );
}
