// Allow Metro to bundle .tflite model files as assets (required by react-native-fast-tflite).
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('tflite');

module.exports = config;
