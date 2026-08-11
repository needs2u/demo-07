// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const path = require('path');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Watch the parent directory to allow importing assets from the main customerapp
config.watchFolders = [path.resolve(__dirname, '..')];

// Firebase compatibility fixes
config.resolver.sourceExts.push('cjs', 'mjs');

module.exports = config;
