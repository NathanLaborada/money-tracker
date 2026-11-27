import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.moneytracker.app',
  appName: 'Money Tracker',
  webDir: 'dist-mobile', // built by `npm run build:mobile`
  backgroundColor: '#0f0000',
  plugins: {
    // Edge-to-edge: the webview draws under the status/nav bars and CSS pads with --safe-area-inset-*.
    SystemBars: { insetsHandling: 'css', initialViewportFitValueHint: 'cover', style: 'DARK' },
  },
};

export default config;
