import { defineConfig } from '@playwright/test';

// Dos servidores, cada uno con almacenamiento nuevo: el límite de salas por red es el real, y una sola red no alcanza para todas las pruebas.
const servidor = (puerto: number) => ({
  command: `node -e "fs.rmSync('node_modules/.tmp/estado-e2e-${puerto}',{recursive:true,force:true})" && npx wrangler dev --port ${puerto} --inspector-port ${puerto + 1000} --persist-to node_modules/.tmp/estado-e2e-${puerto}`,
  url: `http://localhost:${puerto}`, reuseExistingServer: false, timeout: 60_000,
});

export default defineConfig({
  testDir: 'pruebas/e2e',
  outputDir: 'node_modules/.tmp/playwright',
  timeout: 60_000,
  workers: 3,
  fullyParallel: true,
  reporter: 'list',
  use: { testIdAttribute: 'data-prueba', locale: 'es-CO' },
  projects: [
    { name: 'salas', testMatch: 'sala.spec.ts', use: { baseURL: 'http://localhost:8788' } },
    { name: 'pantallas', testIgnore: 'sala.spec.ts', use: { baseURL: 'http://localhost:8789' } },
  ],
  webServer: [servidor(8788), servidor(8789)],
});
