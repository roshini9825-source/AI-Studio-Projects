import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// base './' => works from http, Electron (app://) and Capacitor (https://localhost) alike.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: { firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'] } } } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
