// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Firebase compatibility fixes
config.resolver.sourceExts.push('cjs', 'mjs');

// react-native-maps has no web version and crashes the web bundle on load, so
// web builds get a stand-in (src/shims/react-native-maps.web.js). Android and
// iOS are unchanged.
const path = require('path');
const mapsWebShim = path.resolve(__dirname, 'src/shims/react-native-maps.web.js');
const upstreamResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && (moduleName === 'react-native-maps' || moduleName.startsWith('react-native-maps/'))) {
    return { type: 'sourceFile', filePath: mapsWebShim };
  }
  return (upstreamResolveRequest || context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
