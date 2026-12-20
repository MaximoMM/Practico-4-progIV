import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    dedupe: ['graphql'],
  },
  test: {
    exclude: ['**/node_modules/**', '**/dist/**', 'tests/e2e/**'],
    server: {
      deps: {
        inline: [/^@apollo\//, /^@graphql-tools\//, /^graphql(\/|$)/],
      },
    },
  },
});