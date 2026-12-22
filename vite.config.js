import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths so the built app works from any folder or sub-path.
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});
