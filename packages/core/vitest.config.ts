import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    // Property-based tests generate hundreds of cases; shared CI runners are 2-3x slower than a
    // laptop, so the 5 s default fails them at random.
    testTimeout: 30_000,
  },
})
