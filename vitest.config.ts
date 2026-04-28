import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/**/*.test.ts',
      'scripts/**/*.test.ts',
      'apps/backend/src/**/*.test.ts',
    ],
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: [
        'packages/ai-clients/src/**/*.ts',
        'packages/auth-shared/src/**/*.ts',
        'packages/db/src/**/*.ts',
        'packages/mcp-server/src/**/*.ts',
        'scripts/bootstrap.ts',
        'scripts/generate-binary-fixtures.ts',
        'apps/backend/src/domain/**/*.ts',
        'apps/backend/src/application/**/*.ts',
        'apps/backend/src/infrastructure/auth/**/*.ts',
        'apps/backend/src/infrastructure/api-key/**/*.ts',
        'apps/backend/src/api/**/*.ts',
      ],
      exclude: [
        '**/*.test.ts',
        '**/index.ts',
        'apps/backend/src/infrastructure/logging/**',
        'packages/mcp-server/src/bin.ts',
      ],
    },
  },
  resolve: {
    extensions: ['.ts', '.js'],
  },
});
