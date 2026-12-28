import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.jsonc' }, miniflare: { bindings: { CLAVE_LIDER: '' } } })],
  test: { include: ['pruebas/servidor/**/*.test.ts'] },
});
