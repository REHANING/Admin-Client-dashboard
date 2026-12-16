import { defineConfig } from 'vitest/config';

// Backend unit tests (pure logic with fakes; no database or network needed).
export default defineConfig({
  test: { environment: 'node', include: ['**/*.test.mjs'], exclude: ['node_modules/**'] },
});
