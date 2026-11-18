const { withAppBuildGradle, withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const MARKER = "// @needs2u release-signing";

const applyReleaseSigning = (contents) => {
  if (contents.includes(MARKER)) return contents;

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
            } else {
                storeFile file('debug.keystore')
                storePassword 'android'
                keyAlias 'androiddebugkey'
                keyPassword 'android'
            }
        }`;

  contents = contents.replace(debugSigning, releaseSigning);

  // Set buildTypes.release.signingConfig to signingConfigs.release
  const releaseBuildType = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (releaseBuildType.test(contents)) {
    contents = contents.replace(releaseBuildType, "$1signingConfig signingConfigs.release");
  }

  return contents;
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
