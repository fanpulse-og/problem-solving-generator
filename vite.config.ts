import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' keeps asset paths relative, so the same build works on
// GitHub Pages (sub-path), Netlify and Vercel without changes.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 800 },
  test: {
    globals: true,
    environment: 'node',
    testTimeout: 120000,
    exclude: ['**/node_modules/**', '**/dist/**', '.claude/**'],
    // The question tests are long and synchronous: a pause after each one lets the worker answer
    // the test runner's messages, which otherwise time out after 60 s ("Timeout calling onTaskUpdate").
    setupFiles: ['tests/setup.ts'],
  },
});
