const { withAndroidManifest, withMainActivity } = require("@expo/config-plugins");
const { mergeContents } = require("@expo/config-plugins/build/utils/generateCode");

// A hard orientation lock (app.json's "orientation": "portrait") gets the
// activity pillarboxed by Android whenever the device's actual current
// orientation doesn't match — most tablets rest in landscape. This plugin
// removes the manifest-level lock and instead locks portrait only on
// phones at runtime (MainActivity.onCreate), leaving tablets
// (smallestWidth >= 600dp, same breakpoint the JS responsive helpers use)
// to follow the device's real orientation.
const ORIENTATION_SNIPPET = `
    // The manifest no longer hard-locks portrait — a fixed orientation on
    // a large screen gets pillarboxed by Android whenever the device's
    // actual/current orientation doesn't match. Phones stay portrait-only;
    // tablets (smallestWidth >= 600dp) follow the device's real orientation.
    requestedOrientation = if (resources.configuration.smallestScreenWidthDp >= 600) {
      android.content.pm.ActivityInfo.SCREEN_ORIENTATION_USER
    } else {
      android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
    }`;

module.exports = function withPerDeviceOrientation(config) {
  config = withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    const activity = application?.activity?.find(
      (a) => a.$["android:name"] === ".MainActivity"
    );
    if (activity) {
      activity.$["android:screenOrientation"] = "unspecified";
    }
    return config;
  });

  config = withMainActivity(config, (config) => {
    if (!config.modResults.contents.includes("SCREEN_ORIENTATION_USER")) {
      config.modResults.contents = mergeContents({
        src: config.modResults.contents,
        newSrc: ORIENTATION_SNIPPET,
        anchor: /super\.onCreate\(null\)/,
        offset: 1,
        tag: "per-device-orientation",
        comment: "//",
      }).contents;
    }
    return config;
  });

  return config;
};
