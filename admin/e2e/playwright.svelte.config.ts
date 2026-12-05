import path from 'node:path';
import { defineConfig } from '@playwright/test';
import baseConfig from './playwright.config';

// Runs the existing admin E2E suite against the SvelteKit rewrite (admin-svelte/,
// ADR 0006). Port 4202 so a running `ng serve` on 4201 is never reused by mistake.
// Lives here (not in admin-svelte/) so the specs and the runner share one
// @playwright/test install. Delete with the Angular app at cutover.
const rootDirectory = path.resolve(import.meta.dirname, '../..');
const baseURL = 'http://localhost:4202';

export default defineConfig({
  ...baseConfig,
  reporter: [['html', { outputFolder: '../playwright-report-svelte', open: 'never' }]],
  use: { ...baseConfig.use, baseURL },
  webServer: [
    {
      command: 'firebase emulators:start --only auth --import=./admin/e2e/auth-export',
      cwd: rootDirectory,
      url: 'http://localhost:9099',
      reuseExistingServer: !process.env['CI'],
      timeout: 60_000,
    },
    {
      command: 'cd admin-svelte && E2E=1 bun run dev',
      cwd: rootDirectory,
      url: baseURL,
      reuseExistingServer: !process.env['CI'],
      timeout: 120_000,
    },
  ],
});
