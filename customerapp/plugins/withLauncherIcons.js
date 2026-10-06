const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("@expo/config-plugins");

// Expo builds every launcher icon from the single image in app.json and only
// lets the adaptive background be a flat colour. The designer supplied a full
// per-density set instead (assets/app-icon/res: legacy icon + adaptive
// foreground/background layers, already padded for the launcher mask), so this
// replaces Expo's generated icons with that set after each prebuild.
module.exports = function withLauncherIcons(config) {
  return withDangerousMod(config, [
    "android",
    (config) => {
      const source = path.join(config.modRequest.projectRoot, "assets", "app-icon", "res");
      const target = path.join(config.modRequest.platformProjectRoot, "app", "src", "main", "res");

      for (const dir of fs.readdirSync(source)) {
        const from = path.join(source, dir);
        const to = path.join(target, dir);
        fs.mkdirSync(to, { recursive: true });

        // Expo's icons are .webp; left in place they clash with the .png set
        // ("duplicate resources").
        for (const file of fs.readdirSync(to)) {
          if (file.startsWith("ic_launcher")) fs.rmSync(path.join(to, file));
        }

        for (const file of fs.readdirSync(from)) {
          fs.copyFileSync(path.join(from, file), path.join(to, file));
          // The manifest also points at @mipmap/ic_launcher_round, which the
          // set does not ship separately.
          const round = file.match(/^ic_launcher(\.\w+)$/);
          if (round) {
            fs.copyFileSync(path.join(from, file), path.join(to, `ic_launcher_round${round[1]}`));
          }
        }
      }
      return config;
    },
  ]);
};
