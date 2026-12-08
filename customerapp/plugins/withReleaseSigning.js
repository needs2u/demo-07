const { withAppBuildGradle, withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const MARKER = "// @needs2u release-signing";
const GUARD_MARKER = "// @needs2u release-signing: never the debug key";

// A release must never be signed with the debug key: Google Play rejects it
// ("signed with the wrong key"). Without the release keystore, bundleRelease /
// assembleRelease stop with a clear error. Debug builds are unaffected.
const releaseGuard = `
${GUARD_MARKER}
gradle.taskGraph.whenReady { graph ->
    def releaseTask = graph.allTasks.find { t -> t.project == project && t.name ==~ /(bundle|assemble|package)Release/ }
    def storeFileName = keystoreProperties['storeFile'] ?: 'release.keystore'
    if (releaseTask && (!keystorePropertiesFile.exists() || !file(storeFileName).exists())) {
        throw new GradleException("Release signing key missing: put release.keystore and keystore.properties in " + projectDir + " (or in the app folder before prebuild). Releases are never signed with the debug key.")
    }
}
`;

// Earlier versions fell back to the debug key when keystore.properties was missing.
const debugFallback = /\s*\}\s*else\s*\{\s*storeFile file\('debug\.keystore'\)\s*storePassword 'android'\s*keyAlias 'androiddebugkey'\s*keyPassword 'android'\s*\}(\s*\}\s*\n\s*\}\s*\n\s*buildTypes)/;

const removeDebugFallback = (contents) => {
  contents = contents.replace(debugFallback, "\n            }$1");
  if (!contents.includes(GUARD_MARKER)) {
    contents = contents.replace(/(\n\s*android\s*\{)/, `${releaseGuard}$1`);
  }
  return contents;
};

const applyReleaseSigning = (contents) => {
  if (contents.includes(MARKER)) return removeDebugFallback(contents);

  // Insert keystoreProperties loading right above android {
  const androidBlock = /(android\s*\{)/;
  if (!androidBlock.test(contents)) {
    throw new Error("withReleaseSigning: android block not found in android/app/build.gradle");
  }

  const keystoreLoader = `
${MARKER}: load release keystore if present
def keystorePropertiesFile = file("keystore.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}
`;

  contents = contents.replace(androidBlock, `${keystoreLoader}\n$1`);

  // Insert release signingConfig
  const debugSigning = /(signingConfigs\s*\{\s*\n\s*debug\s*\{[^}]*\})/;
  if (!debugSigning.test(contents)) {
    throw new Error("withReleaseSigning: signingConfigs.debug not found in android/app/build.gradle");
  }

  const releaseSigning = `$1
        release {
            if (keystorePropertiesFile.exists()) {
                storeFile file(keystoreProperties['storeFile'] ?: 'release.keystore')
                storePassword keystoreProperties['storePassword']
                keyAlias keystoreProperties['keyAlias']
                keyPassword keystoreProperties['keyPassword']
            }
        }`;

  contents = contents.replace(debugSigning, releaseSigning);

  // Set buildTypes.release.signingConfig to signingConfigs.release
  const releaseBuildType = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (releaseBuildType.test(contents)) {
    contents = contents.replace(releaseBuildType, "$1signingConfig signingConfigs.release");
  }

  return removeDebugFallback(contents);
};

module.exports = function withReleaseSigning(config) {
  // 1. Update android/app/build.gradle
  config = withAppBuildGradle(config, (config) => {
    config.modResults.contents = applyReleaseSigning(config.modResults.contents);
    return config;
  });

  // 2. Copy release.keystore and keystore.properties from project root into android/app/ if they exist
  config = withDangerousMod(config, [
    "android",
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const targetDir = path.join(projectRoot, "android", "app");

      const filesToCopy = ["release.keystore", "keystore.properties"];
      for (const fileName of filesToCopy) {
        const src = path.join(projectRoot, fileName);
        const dst = path.join(targetDir, fileName);
        if (fs.existsSync(src) && !fs.existsSync(dst)) {
          fs.copyFileSync(src, dst);
        }
      }
      return config;
    },
  ]);

  return config;
};

module.exports.applyReleaseSigning = applyReleaseSigning;
