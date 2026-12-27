import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sunnystep.game',
  appName: 'SunnyStep',
  webDir: 'dist',
  backgroundColor: '#0c1124',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;

