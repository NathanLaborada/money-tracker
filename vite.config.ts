import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Listen on this laptop only — not exposed to the local network.
  server: { host: 'localhost', port: 5173, strictPort: true }, // fixed port: localStorage is per address
  preview: { host: 'localhost', port: 4173 },
  test: { include: ['src/**/*.test.ts'] },
});
