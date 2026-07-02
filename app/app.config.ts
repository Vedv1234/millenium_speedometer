import { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * Expo config. Firebase keys are read from environment variables (see .env.example)
 * and exposed under `extra` so the JS runtime can read them via expo-constants.
 * If they are absent the app still runs in local-only mode (see src/firebase/config.ts).
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Millenium Speedometer',
  slug: 'millenium-speedometer',
  version: '0.1.0',
  orientation: 'portrait',
  scheme: 'milleniumspeedometer',
  userInterfaceStyle: 'dark',
  icon: './assets/icon.png',
  splash: {
    image: './assets/splash.png',
    backgroundColor: '#06080f',
    resizeMode: 'contain',
  },
  assetBundlePatterns: ['assets/models/*'],
  android: {
    package: 'com.millenium.speedometer',
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#06080f',
    },
    permissions: [
      'ACCESS_FINE_LOCATION',
      'ACCESS_COARSE_LOCATION',
      'ACCESS_BACKGROUND_LOCATION',
      'FOREGROUND_SERVICE',
      'FOREGROUND_SERVICE_LOCATION',
      'HIGH_SAMPLING_RATE_SENSORS',
      // CAMERA powers the round 79–86 ADAS features (sign/lane/depth/driver/traffic-light).
      // Declared up front so the dev build can grant it once a camera frame provider is attached.
      'CAMERA',
    ],
  },
  ios: {
    bundleIdentifier: 'com.millenium.speedometer',
    infoPlist: {
      NSLocationWhenInUseUsageDescription: 'Used to measure and record your speed and trips.',
      NSLocationAlwaysAndWhenInUseUsageDescription: 'Used to keep recording your trip in the background.',
      NSMotionUsageDescription: 'Used for transport-mode detection and sensor-fusion speed.',
      NSCameraUsageDescription: 'Optional: enables on-device driving-assist features (sign, lane, traffic-light and driver-attention detection). All processing stays on your device.',
    },
  },
  plugins: [
    [
      'expo-location',
      {
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    [
      'react-native-fast-tflite',
      {
        // Enable GPU/NNAPI delegate where available for faster on-device inference.
        enableCoreMLDelegate: false,
        enableAndroidGpuLibraries: true,
      },
    ],
    // To activate the road-facing camera for the ADAS features, install a camera library that
    // exposes RGB frames (e.g. `react-native-vision-camera` + a frame-processor/resize plugin) and
    // add its config plugin here, then push frames into `sharedFrameSource` (see DriveScreen).
  ],
  extra: {
    firebase: {
      apiKey: process.env.FIREBASE_API_KEY ?? '',
      authDomain: process.env.FIREBASE_AUTH_DOMAIN ?? '',
      projectId: process.env.FIREBASE_PROJECT_ID ?? '',
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET ?? '',
      messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID ?? '',
      appId: process.env.FIREBASE_APP_ID ?? '',
    },
  },
});
