const fs = require('fs');
const path = require('path');

// Firebase (Crashlytics) is only linked into the iOS app when
// GoogleService-Info.plist is present, the same rule app.config.js uses for
// the Firebase plugins. Without the plist those plugins are left out, so
// nothing switches the Podfile to dynamic frameworks, and react-native-firebase
// stops `pod install` ("SPM + static linkage is not supported"). The app runs
// fine without it: src/lib/crashReporting.ts turns itself off when the native
// module is missing. Android is unaffected.
const plist = process.env.GOOGLE_SERVICE_INFO_PLIST || './GoogleService-Info.plist';
const hasIosFirebase = fs.existsSync(path.resolve(__dirname, plist));

module.exports = {
  dependencies: hasIosFirebase
    ? {}
    : {
        '@react-native-firebase/app': { platforms: { ios: null } },
        '@react-native-firebase/crashlytics': { platforms: { ios: null } },
      },
};
