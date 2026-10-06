import { Platform } from 'react-native';
import Constants from 'expo-constants';

// Firebase Crashlytics (Firebase console > Crashlytics). Its native module
// only exists in real builds, so everything here is a no-op in Expo Go and on
// web, and in any build made without google-services.json (app.config.js
// leaves the Firebase plugins out in that case).
//
// Once started, Crashlytics installs its own global handler: uncaught JS
// errors and unhandled promise rejections are reported without any further
// code. reportError() is for errors the app catches itself.
type CrashlyticsApi = typeof import('@react-native-firebase/crashlytics');

let api: CrashlyticsApi | null = null;

const isExpoGo =
  Constants.appOwnership === 'expo' || (Constants as any).executionEnvironment === 'storeClient';

// Started at import (index.ts imports this file first) so errors thrown while
// the rest of the app is still loading are caught too.
if (!isExpoGo && Platform.OS !== 'web') {
  try {
    const loaded: CrashlyticsApi = require('@react-native-firebase/crashlytics');
    loaded.getCrashlytics();
    api = loaded;
  } catch (e: any) {
    console.warn('[Crashlytics] Not available in this build:', e?.message || e);
  }
}

export function reportError(error: unknown, context?: string) {
  if (!api) return;
  try {
    const crashlytics = api.getCrashlytics();
    if (context) api.log(crashlytics, context);
    api.recordError(crashlytics, error instanceof Error ? error : new Error(String(error)));
  } catch {}
}

// Lets a crash be traced back to the account it happened on. Pass null on
// sign-out.
export function setCrashUser(userId: string | null | undefined) {
  if (!api) return;
  try {
    api.setUserId(api.getCrashlytics(), userId ? String(userId) : '').catch(() => {});
  } catch {}
}
