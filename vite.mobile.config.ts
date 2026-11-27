import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Phone app build: mobile/ → dist-mobile/, which Capacitor copies into the Android project.
export default defineConfig({
  root: 'mobile',
  base: './', // the APK loads files from disk, so asset paths must be relative
  plugins: [react()],
  build: { outDir: '../dist-mobile', emptyOutDir: true },
  server: { host: 'localhost', port: 5174, strictPort: true },
});
