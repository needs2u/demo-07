const { withDangerousMod } = require("@expo/config-plugins");
const { mergeContents } = require("@expo/config-plugins/build/utils/generateCode");
const fs = require("fs");
const path = require("path");

// Xcode 26.3's Swift 6.2 compiler fails to archive ExpoSpeechRecognition
// with "sending 'x' risks causing data races" even though its own podspec
// already pins swift_version = '5.4' — the pod-level pin apparently isn't
// enough on its own under this toolchain (see the closely related
// https://github.com/expo/expo/issues/47539 and #43199, where a Podfile
// post_install override with this exact combination of settings was what
// actually worked, not SWIFT_STRICT_CONCURRENCY alone). post_install runs
// after CocoaPods applies podspec-derived build settings, so this override
// takes precedence. Scoped to just this one target — other Expo module pods
// (e.g. ExpoModulesCore) use the Swift 6-only `sending` keyword in their own
// sources and would fail to *parse* under a forced Swift 5.10 language mode,
// and ExpoModulesJSI already has a verified-working fix (source patches via
// patch-package) from a real CI run that we don't want to risk regressing.
module.exports = function withSwiftStrictConcurrencyFix(config) {
  return withDangerousMod(config, [
    "ios",
    (config) => {
      const podfilePath = path.join(config.modRequest.platformProjectRoot, "Podfile");
      const contents = fs.readFileSync(podfilePath, "utf-8");

      const result = mergeContents({
        tag: "withSwiftStrictConcurrencyFix",
        src: contents,
        newSrc: [
          "    installer.pods_project.targets.each do |target|",
          "      next unless target.name == 'ExpoSpeechRecognition'",
          "      target.build_configurations.each do |build_config|",
          "        build_config.build_settings['SWIFT_VERSION'] = '5.10'",
          "        build_config.build_settings['SWIFT_STRICT_CONCURRENCY'] = 'minimal'",
          "        build_config.build_settings['SWIFT_COMPILATION_MODE'] = 'singlefile'",
          "      end",
          "    end",
        ].join("\n"),
        anchor: /post_install do \|installer\|/,
        offset: 1,
        comment: "#",
      });

      if (!result.didMerge) {
        throw new Error(
          "withSwiftStrictConcurrencyFix: could not find 'post_install do |installer|' in ios/Podfile to patch"
        );
      }

      fs.writeFileSync(podfilePath, result.contents);
      return config;
    },
  ]);
};
