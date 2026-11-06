const fs = require('fs');
const path = require('path');

// Extends app.json. Android push tokens come from Firebase Cloud Messaging, so
// the build must embed google-services.json (Firebase console > Project
// settings > Android app com.needs2u.customer). The file is gitignored: keep
// it next to this file, or point GOOGLE_SERVICES_JSON at it (EAS file env var).
//
// Crashlytics needs the same file on Android, and GoogleService-Info.plist
// (same console page, iOS app com.needs2u.customer) on iOS — kept next to
// this file too, or pointed at by GOOGLE_SERVICE_INFO_PLIST.
module.exports = ({ config }) => {
  // The Google Maps key lives once, in app.json (android.config.googleMaps).
  // That section is stripped from the config the running app can read, so it
  // is copied into `extra` for the address search (src/lib/googlePlaces.ts).
  const withMapsKey = {
    ...config,
    extra: { ...config.extra, googleMapsApiKey: config.android?.config?.googleMaps?.apiKey },
  };

  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  const googleServicesPlist = process.env.GOOGLE_SERVICE_INFO_PLIST || './GoogleService-Info.plist';
  const hasAndroidFile = fs.existsSync(path.resolve(__dirname, googleServicesFile));
  const hasIosFile = fs.existsSync(path.resolve(__dirname, googleServicesPlist));

  if (!hasAndroidFile) {
    console.warn(
      '[Push] google-services.json not found — this Android build will NOT be able to receive push notifications or report crashes.'
    );
  }

  // Release builds are shrunk by R8 (android.enableMinifyInReleaseBuilds in
  // the generated gradle.properties). react-native-maps brings in WorkManager
  // 2.9 and with it Room 2.5, whose keep rule keeps WorkManager's database
  // class but not the constructor Room calls by reflection: R8 removed it and
  // the app closed at launch ("Failed to create an instance of class
  // androidx.work.impl.WorkDatabase"). Newer Room versions ship this rule.
  const buildProperties = {
    android: { extraProguardRules: '-keep class * extends androidx.room.RoomDatabase { void <init>(); }' },
  };

  if (!hasAndroidFile && !hasIosFile) {
    return { ...withMapsKey, plugins: [...(withMapsKey.plugins || []), ['expo-build-properties', buildProperties]] };
  }

  return {
    ...withMapsKey,
    android: hasAndroidFile ? { ...withMapsKey.android, googleServicesFile } : withMapsKey.android,
    ios: hasIosFile ? { ...withMapsKey.ios, googleServicesFile: googleServicesPlist } : withMapsKey.ios,
    // The Firebase plugins refuse to prebuild a platform whose config file is
    // missing, so they are only added once at least one file is present. An
    // iOS build without the plist then stops with a clear error instead of
    // shipping an app that crashes on launch.
    plugins: [
      ...(withMapsKey.plugins || []),
      '@react-native-firebase/app',
      '@react-native-firebase/crashlytics',
      // Firebase's iOS SDK is linked as dynamic frameworks.
      ['expo-build-properties', { ...buildProperties, ios: { useFrameworks: 'dynamic' } }],
    ],
  };
};
