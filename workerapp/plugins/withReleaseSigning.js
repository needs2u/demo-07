const { withAppBuildGradle } = require("@expo/config-plugins");

// Signs release builds made on this PC with the Play Store upload key, in
// place of the template's debug key (which every Android SDK has, so Google
// Play refuses anything signed with it).
//
// The key and its passwords are never in the project. They are Gradle
// properties on the build machine, in %USERPROFILE%\.gradle\gradle.properties,
// named after the `prefix` this plugin is given in app.json:
//
//   <prefix>_UPLOAD_STORE_FILE=E:/keys/needs2u-customer-upload.jks
//   <prefix>_UPLOAD_STORE_PASSWORD=...
//   <prefix>_UPLOAD_KEY_ALIAS=...
//   <prefix>_UPLOAD_KEY_PASSWORD=...
//
// Without them a release APK is still made, signed with the debug key for
// testing, with a warning; a Play Store bundle (bundleRelease) stops with an
// error instead, since Google Play would refuse it.
const MARKER = "// @needs2u release-signing";

const applyReleaseSigning = (contents, prefix) => {
  if (contents.includes(MARKER)) return contents;
  const prop = (name) => `findProperty('${prefix}_UPLOAD_${name}')`;

  const signing = /(signingConfigs\s*\{\s*\n\s*debug\s*\{[^}]*\})/;
  if (!signing.test(contents)) throw new Error("withReleaseSigning: signingConfigs.debug not found in android/app/build.gradle");
  contents = contents.replace(signing, `$1
        ${MARKER}: the upload key, when this PC has it (see plugins/withReleaseSigning.js).
        if (${prop("STORE_FILE")}) {
            release {
                storeFile file(${prop("STORE_FILE")})
                storePassword ${prop("STORE_PASSWORD")}
                keyAlias ${prop("KEY_ALIAS")}
                keyPassword ${prop("KEY_PASSWORD")}
            }
        }`);

  const releaseType = /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/;
  if (!releaseType.test(contents)) throw new Error("withReleaseSigning: buildTypes.release signingConfig not found in android/app/build.gradle");
  contents = contents.replace(releaseType, "$1signingConfig signingConfigs.findByName('release') ?: signingConfigs.debug");

  return `${contents.trimEnd()}

${MARKER}: a Play Store bundle must carry the upload key.
gradle.taskGraph.whenReady { graph ->
    if (${prop("STORE_FILE")}) return
    if (graph.allTasks.any { it.path == ':app:bundleRelease' }) {
        throw new GradleException("No upload key: set ${prefix}_UPLOAD_STORE_FILE, ${prefix}_UPLOAD_STORE_PASSWORD, ${prefix}_UPLOAD_KEY_ALIAS and ${prefix}_UPLOAD_KEY_PASSWORD in %USERPROFILE%\\\\.gradle\\\\gradle.properties. Google Play refuses a bundle signed with the debug key.")
    }
    if (graph.allTasks.any { it.path == ':app:assembleRelease' }) {
        logger.warn("WARNING: no upload key (${prefix}_UPLOAD_STORE_FILE); this release APK is signed with the DEBUG key. Testing only, not for Google Play.")
    }
}
`;
};

module.exports = function withReleaseSigning(config, { prefix }) {
  if (!prefix) throw new Error("withReleaseSigning: give it a prefix, e.g. NEEDS2U_CUSTOMER");
  return withAppBuildGradle(config, (config) => {
    config.modResults.contents = applyReleaseSigning(config.modResults.contents, prefix);
    return config;
  });
};
module.exports.applyReleaseSigning = applyReleaseSigning;
