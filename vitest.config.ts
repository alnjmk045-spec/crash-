import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'url';

/**
 * Vitest resolves the same `@/` alias the app uses, so a unit test can import a
 * real module instead of a copy of its logic. Tests keep their own relative
 * imports and still work.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node'
  }
});
