import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'ES2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1800,
  },
});
