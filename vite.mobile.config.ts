import { readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// iPhone web app: writes sw.js, a service worker that stores every built file so the app opens offline.
// Each build gets a new cache name, so the phone fetches the new version in the background and shows it
// on the next launch. Unused inside the APK (main.tsx registers it only in a browser).
const offline: Plugin = {
  name: 'offline-service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = ['./', ...Object.keys(bundle), ...readdirSync('mobile/public')];
    this.emitFile({
      type: 'asset',
      fileName: 'sw.js',
      source: `const CACHE = 'monii-${Date.now()}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});
// Keep the previous version too: a page still open from it may lazy-load one of its plugin chunks.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.sort().slice(0, -2).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// This version's cache first: caches.match() alone searches oldest-first and would serve the old version forever.
const OPTS = { ignoreSearch: true, ignoreVary: true };
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(e.request, OPTS))
      .then((hit) => hit || caches.match(e.request, OPTS))
      .then((hit) => hit || fetch(e.request)),
  );
});
`,
    });
  },
};

// Phone app build: mobile/ → dist-mobile/, which Capacitor copies into the Android project
// and GitHub Pages publishes as the iPhone web app.
export default defineConfig({
  root: 'mobile',
  base: './', // the APK loads files from disk and Pages serves from /money-tracker/, so paths must be relative
  plugins: [react(), offline],
  build: { outDir: '../dist-mobile', emptyOutDir: true },
  server: { host: 'localhost', port: 5174, strictPort: true },
});
