import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      'server-only': fileURLToPath(new URL('./test/server-only-stub.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    // Several suites read and write the same seeded database. Running files in parallel
    // makes them race — one edits an exercise to prove provenance while another counts
    // rows. The whole suite takes seconds; serialising it is cheaper than the flake.
    fileParallelism: false,
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.ts', 'prisma/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/__*', '**/zz*'],
  },
})
