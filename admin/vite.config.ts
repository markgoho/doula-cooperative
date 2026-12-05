import path from 'node:path';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';

const repoRoot = path.resolve(import.meta.dirname, '..');
const functionsBase = 'http://localhost:5001/doula-cooperative/us-east4';

// Mirrors admin/proxy.conf.json: local API calls go to the Functions emulator.
const apiFunctions: Record<string, string> = {
  '/api/admin/messages': 'adminMessagesApi',
  '/api/admin/unclaimed-profiles': 'adminUnclaimedProfilesApi',
  '/api/admin/match-requests': 'adminMatchRequestsApi',
  '/api/admin/settings': 'adminSettingsApi',
  '/api/admin/members': 'adminMembersApi',
  '/api/analytics': 'analyticsApi',
  '/api/profiles': 'profilesApi',
};

const emulatorProxy = Object.fromEntries(
  Object.entries(apiFunctions).map(([route, fn]) => [
    route,
    { target: `${functionsBase}/${fn}`, changeOrigin: true, secure: false },
  ]),
);

function devProxy(mode: string) {
  // E2E mocks every API call with page.route(), so it opts out of the proxy.
  if (process.env['E2E']) return {};
  if (mode === 'prod') {
    return {
      '/api': { target: 'https://doula-coop-admin.web.app', changeOrigin: true, secure: true },
    };
  }
  return emulatorProxy;
}

export default defineConfig(({ mode }) => ({
  plugins: [
    sveltekit({
      compilerOptions: {
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
      },
      preprocess: vitePreprocess(),
      // SPA: no prerendered pages; Firebase Hosting rewrites every path to index.html.
      adapter: adapter({ fallback: 'index.html' }),
    }),
    svelteTesting(),
  ],
  css: {
    preprocessorOptions: {
      scss: { loadPaths: [repoRoot] },
    },
  },
  // `vite dev --mode prod` (start:prod): production Auth, and /api proxied to the
  // deployed admin site, which rewrites it to the live Functions.
  define: mode === 'prod' ? { 'import.meta.env.VITE_USE_PRODUCTION': JSON.stringify('true') } : {},
  server: {
    port: 4201,
    strictPort: true,
    proxy: devProxy(mode),
  },
  test: {
    expect: { requireAssertions: true },
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.ts'],
    setupFiles: ['./src/test-setup.ts'],
  },
}));
