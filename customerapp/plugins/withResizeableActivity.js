const { withAndroidManifest } = require("@expo/config-plugins");

// Android 12+ letterboxes (pillarboxes with black bars) any app whose
// activity declares a fixed orientation ("portrait" here — see app.json)
// unless the app explicitly opts in to large-screen support via
// resizeableActivity="true" on <application>. Without this, the app
// renders in a phone-sized, centered window with black bars on tablets —
// exactly what showed up on the Medium_Tablet emulator.
module.exports = function withResizeableActivity(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (application) {
      application.$["android:resizeableActivity"] = "true";
    }
    return config;
  });
};
