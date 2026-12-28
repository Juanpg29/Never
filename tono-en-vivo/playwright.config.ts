import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'pruebas/e2e',
  outputDir: 'node_modules/.tmp/playwright',
  timeout: 60_000,
  workers: 3,
  fullyParallel: true,
  reporter: 'list',
  use: { testIdAttribute: 'data-prueba', baseURL: 'http://localhost:8788', locale: 'es-CO' },
  // Almacenamiento nuevo en cada corrida: el límite de salas por red es el real.
  webServer: {
    command: `node -e "fs.rmSync('node_modules/.tmp/estado-e2e',{recursive:true,force:true})" && npx wrangler dev --port 8788 --persist-to node_modules/.tmp/estado-e2e`,
    url: 'http://localhost:8788', reuseExistingServer: false, timeout: 60_000,
  },
});
