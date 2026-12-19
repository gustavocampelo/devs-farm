import { defineConfig } from '@playwright/test';

export default defineConfig({
  // The indoor and visit tests run multiple animated scenes on a CPU-only runner.
  workers: process.env.CI ? 1 : undefined,
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:5186', browserName: 'chromium' },
  webServer: {
    env: { VITE_MOCK_BACKEND: 'true' },
    command: 'npm run dev -- --port 5186 --strictPort',
    url: 'http://127.0.0.1:5186',
    reuseExistingServer: !process.env.CI,
  },
});
