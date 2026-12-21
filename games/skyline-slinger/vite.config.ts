import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

// GameVerse integration: relative base so the build runs from any folder
// (http, file://, app:// in Electron, Capacitor webview). No remote assets.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {'@': path.resolve(__dirname, '.')},
  },
  build: {chunkSizeWarningLimit: 2500},
});
