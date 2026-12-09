/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Served from https://dxvy.github.io/Echo/ on GitHub Pages
  base: '/Echo/',
  plugins: [react(), tailwindcss()],
  // ES module workers can share chunks (JSZip stays out of the main bundle)
  worker: { format: 'es' },
  build: {
    // Keep fonts as separate files: inlining them as base64 would bloat the JS/CSS
    assetsInlineLimit: 0,
    // dist/.vite/manifest.json: lets size-limit tell the initial chunks from lazy ones
    manifest: true,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
        'src/main.tsx',
        'src/**/*.d.ts',
        // Three-line entry point wiring runParse (tested) to the worker global; covered by e2e
        'src/workers/parser.worker.ts',
      ],
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      thresholds: {
        // Spec section 7: 70% global, 90% on business logic
        lines: 70,
        functions: 70,
        branches: 70,
        statements: 70,
        'src/core/**': {
          lines: 90,
          functions: 90,
          branches: 90,
          statements: 90,
        },
      },
    },
  },
});
