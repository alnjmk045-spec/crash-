import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Vitest runs the unit tests against the source tree directly. The `@/` alias
 * mirrors tsconfig so test files can import the same modules the app imports.
 * DATABASE_URL is a dummy: importing the Prisma client must not need a real
 * database, and no test in this repo opens a connection.
 */
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) }
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    env: {
      DATABASE_URL: 'postgresql://test:test@127.0.0.1:5432/fortress_test',
      AUTH_SECRET: 'test-secret-that-is-long-enough-for-hs256-signing-0001'
    }
  }
});
