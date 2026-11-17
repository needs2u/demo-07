const fs = require("fs");
const path = require("path");
const { withDangerousMod, withGradleProperties } = require("@expo/config-plugins");

// On Windows the native (C++) builds create paths over 300 characters, past
// the 260 Windows allows by default, and fail with "ninja: error: mkdir(...)".
// The ninja of the SDK's default CMake (3.22.1) cannot go past that limit;
// the one of CMake 3.31.6 can, once long paths are on in Windows
// (LongPathsEnabled). local.properties' cmake.dir applies to the app and to
// every library. Only on Windows, and only when that CMake is installed.
const WINDOWS_CMAKE_VERSION = "3.31.6";
const withWindowsCMake = (config) =>
  withDangerousMod(config, [
    "android",
    async (config) => {
      const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT
        || (process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Android", "Sdk"));
      const cmakeDir = sdk && path.join(sdk, "cmake", WINDOWS_CMAKE_VERSION);
      if (process.platform !== "win32" || !cmakeDir || !fs.existsSync(cmakeDir)) return config;
      const file = path.join(config.modRequest.platformProjectRoot, "local.properties");
      const lines = fs.existsSync(file)
        ? fs.readFileSync(file, "utf8").split(/\r?\n/).filter((line) => line && !line.startsWith("cmake.dir="))
        : [];
      lines.push(`cmake.dir=${cmakeDir.replace(/\\/g, "/")}`);
      fs.writeFileSync(file, lines.join("\n") + "\n");
      return config;
    },
  ]);

module.exports = function withGradlePropertiesModification(config) {
  config = withWindowsCMake(config);
  return withGradleProperties(config, (config) => {
    const addProperty = (key, value) => {
      const idx = config.modResults.findIndex((p) => p.key === key);
      if (idx !== -1) {
        config.modResults[idx].value = value;
      } else {
        config.modResults.push({ type: "property", key, value });
      }
    };

    addProperty("android.useAndroidX", "true");
    // No dependency uses the old support libraries any more, and Jetifier
    // rewriting react-android ran release builds out of memory.
    addProperty("android.enableJetifier", "false");
    // Release builds (R8, CMake, Kotlin, Metro) - tuned to prevent Windows virtual memory / paging exhaustion
    addProperty("org.gradle.jvmargs", "-Xmx2048m -XX:MaxMetaspaceSize=512m");
    addProperty("kotlin.daemon.jvmargs", "-Xmx1024m -XX:MaxMetaspaceSize=384m -XX:-UseParallelGC");
    addProperty("org.gradle.parallel", "false");
    addProperty("org.gradle.workers.max", "2");

    return config;
  });
};
