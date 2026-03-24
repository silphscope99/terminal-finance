import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.terminalfinance.app',
  appName: 'SANDTECH',
  webDir: 'out',
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      backgroundColor: '#000000',
      style: 'DARK'
    }
  }
};

export default config;
