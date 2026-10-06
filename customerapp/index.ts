/// <reference path="./nativewind-env.d.ts" />
import { registerRootComponent } from 'expo';
import './src/lib/crashReporting';
import { LogBox } from 'react-native';

LogBox.ignoreLogs([
  'ProgressBarAndroid has been extracted',
  'SafeAreaView has been deprecated',
  'Clipboard has been extracted',
  'PushNotificationIOS has been extracted',
  'Invalid prop',
  'React.Fragment can only have',
  'expo-notifications',
  'Android Push notifications',
  'expo-av',
]);

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
