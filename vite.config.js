import { defineConfig } from 'vite';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Give the service worker's cache a unique name per build, so every deploy
 * replaces the previously cached app instead of piling up old files.
 */
function stampServiceWorker() {
  let outDir;
  return {
    name: 'stamp-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const file = resolve(outDir, 'sw.js');
      if (!existsSync(file)) return;
      const id = (process.env.GITHUB_SHA || Date.now().toString(36)).slice(0, 12);
      writeFileSync(file, readFileSync(file, 'utf8').replaceAll('__BUILD_ID__', id));
    },
  };
}

export default defineConfig({
  // Relative paths so the built app works from any folder or sub-path.
  base: './',
  plugins: [stampServiceWorker()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});
