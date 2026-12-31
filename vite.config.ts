import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Component tests opt in to a DOM with: // @vitest-environment happy-dom
    environment: 'node',
  },
});
