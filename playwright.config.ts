import { defineConfig, devices } from '@playwright/test'

const PORT = 3133

export default defineConfig({
  testDir: 'test/browser',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}`, locale: 'fr-FR', timezoneId: 'Africa/Douala' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chromium', launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined } } }],
  webServer: {
    command: 'node .output/server/index.mjs',
    url: `http://localhost:${PORT}/connexion`,
    env: {
      PORT: String(PORT),
      NUXT_API_BASE: process.env.LARAVEL_URL ?? 'http://localhost:8000',
      NUXT_SESSION_PASSWORD: process.env.NUXT_SESSION_PASSWORD || 'browser-tests-only-session-secret-not-for-production',
      NUXT_SITE_ORIGIN: `http://localhost:${PORT}`,
    },
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
