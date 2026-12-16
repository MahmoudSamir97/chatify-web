import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 40000,
  expect: { timeout: 8000 },
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173', channel: process.env.PLAYWRIGHT_CHANNEL },
  webServer: [
    {
      command: 'node scripts/test-api.mjs',
      url: 'http://127.0.0.1:4174/api/health',
      timeout: 120000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    },
    {
      command: 'npm run dev -- --host localhost --port 4173 --strictPort',
      url: 'http://localhost:4173',
      env: {
        VITE_API_URL: 'http://localhost:4174/api',
        VITE_SOCKET_URL: 'http://localhost:4174',
      },
    },
  ],
});
