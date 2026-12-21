import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.gameverse.app',
  appName: 'Gaming Verse',
  webDir: 'dist',
  server: { androidScheme: 'https', cleartext: false },
  android: { allowMixedContent: false, webContentsDebuggingEnabled: false },
  plugins: {
    SplashScreen: { launchShowDuration: 1500, launchAutoHide: false, backgroundColor: '#070a18', showSpinner: false },
    StatusBar: { style: 'DARK', backgroundColor: '#070a18' },
  },
};
export default config;
