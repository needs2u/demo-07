const fs = require('fs');
const path = require('path');

// Extends app.json. Android push tokens come from Firebase Cloud Messaging, so
// the build must embed google-services.json (Firebase console > Project
// settings > Android app com.needs2u.customer). The file is gitignored: keep
// it next to this file, or point GOOGLE_SERVICES_JSON at it (EAS file env var).
module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || './google-services.json';

  if (!fs.existsSync(path.resolve(__dirname, googleServicesFile))) {
    console.warn(
      '[Push] google-services.json not found — this Android build will NOT be able to receive push notifications.'
    );
    return config;
  }

  return {
    ...config,
    android: { ...config.android, googleServicesFile },
  };
};
