const { withGradleProperties } = require("@expo/config-plugins");

module.exports = function withGradlePropertiesModification(config) {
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
    addProperty("android.enableJetifier", "true");

    return config;
  });
};
