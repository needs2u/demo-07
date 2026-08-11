/// <reference path="./nativewind-env.d.ts" />
import 'react-native-gesture-handler';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import AnimatedAppSplash from './src/components/AnimatedAppSplash';

export default function App() {
  return (
    <SafeAreaProvider>
      <AnimatedAppSplash>
        <AppNavigator />
      </AnimatedAppSplash>
    </SafeAreaProvider>
  );
}
