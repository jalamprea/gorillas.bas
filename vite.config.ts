import { defineConfig } from 'vitest/config';
import { serviceWorker } from './src/pwa/build-plugin.ts';

export default defineConfig({
  plugins: [serviceWorker()],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Component tests opt in to a DOM with: // @vitest-environment happy-dom
    environment: 'node',
  },
});
