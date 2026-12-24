import { defineConfig } from 'vitest/config'
const api = process.argv.some((a) => a.includes('integration'))
export default defineConfig({ test: { globalSetup: api ? ['tests/server.ts'] : [], testTimeout: 30_000, hookTimeout: 90_000, fileParallelism: !api } })
