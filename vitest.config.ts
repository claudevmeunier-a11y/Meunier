import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    // Todos os testes usam a mesma base; executar em sequência evita interferência.
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
