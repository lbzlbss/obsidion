import { resolve } from 'path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';

const coreAlias = {
  '@obsidion/core': resolve('../../packages/core/src/index.ts'),
};

export default defineConfig({
  main: {
    resolve: { alias: coreAlias },
    plugins: [externalizeDepsPlugin({ exclude: ['@obsidion/core'] })],
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
        '@obsidion/core': resolve('../../packages/core/src/index.ts'),
      },
    },
    plugins: [react()],
  },
});
