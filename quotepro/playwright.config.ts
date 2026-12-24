import { defineConfig, devices } from '@playwright/test'
const port = Number(process.env.QP_PORT ?? 8790)
export default defineConfig({
  testDir: 'tests/e2e', timeout: 60_000, workers: process.env.CI ? 2 : 3, fullyParallel: true, retries: 0, reporter: 'list',
  expect: { timeout: 8000 },
  use: { actionTimeout: 8000, navigationTimeout: 15_000, baseURL: `http://localhost:${port}`, locale: 'es-MX', timezoneId: 'America/Mexico_City' },
  webServer: { command: `QP_PORT=${port} node tests/server.ts`, url: `http://localhost:${port}/api/health`, timeout: 90_000, reuseExistingServer: true, gracefulShutdown: { signal: 'SIGTERM', timeout: 3000 } },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }, { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /(flow|pages)/ },
    // Se activan en CI, donde esos navegadores están instalados
    ...(process.env.QP_ALL ? [{ name: 'firefox', use: { ...devices['Desktop Firefox'] }, testMatch: /(flow|features)/ }, { name: 'iphone', use: { ...devices['iPhone 15'] }, testMatch: /(flow|features)/ }] : [])],
})
