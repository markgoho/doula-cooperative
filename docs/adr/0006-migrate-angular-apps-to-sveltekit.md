---
status: accepted
---

# Migrate the Admin and Members apps from Angular to SvelteKit

We are moving all our applications off Angular. Both apps will be rewritten in **Svelte 5 + SvelteKit**, built as a static SPA (`@sveltejs/adapter-static` with a fallback page, no SSR). They stay on Firebase Hosting under the existing `admin-site` and `members-site` targets, and keep the existing `/api/**` rewrites to Functions. This is a long-term preference for a lighter framework with less boilerplate, not a fix for a current defect. We accept the rewrite cost: about 31k lines and 47 unit specs across the two apps.

## Decisions

- **Order:** Admin first (smaller, internal, lower risk), then Members only after Admin has shipped and settled. Admin proves the stack, the test setup and the Hosting deploy.
- **Per-app big-bang, not route-by-route:** each app is rewritten whole in a new project and cut over in one Hosting deploy. We do not run Angular and Svelte side by side inside one app.
- **Acceptance gate:** an app is done when its existing Playwright e2e suite passes against the Svelte build with only selector/startup changes, no weakened assertions.
- **Feature freeze:** no new features in an Angular app while its migration is in progress. Bug fixes only.
- **Firebase:** keep the plain `firebase` web SDK (already used; no AngularFire). Access stays behind service modules; components never call Firebase directly.
- **Routing:** SvelteKit file-based routes. Tabs and filters that change a view stay routes (linkable, back-button navigable), not component state.
- **State and data:** runes (`$state`, `$derived`) replace signals; async data loads through route `load` functions or a small shared resource helper, replacing Angular's `resource`.
- **Testing:** keep Vitest; `@testing-library/svelte` replaces `@testing-library/angular`. Same rules: SIFERS `setup()`, user-facing behavior, no service specs.
- **Styles:** reuse `portal-styles/` SCSS as is.
- **Tooling:** Bun as package manager, latest stable Svelte/SvelteKit/Vite.

## Consequences

- CLAUDE.md, `admin/CONTEXT.md`, `members/CONTEXT.md`, `CONTEXT-MAP.md` and the Angular-specific guidance (`members/RESOURCE_PATTERN.md`, zoneless test migration) must be updated as each app cuts over.
- Angular-only work in flight (e.g. the zoneless test migration) stops for an app once its rewrite begins.
- Functions APIs, Firestore rules and the Hugo site are unaffected.

## Admin cutover (2026-12-05)

The Admin app cut over: `admin/` is now the SvelteKit app (built to `admin/build`), and the Angular source is gone. The existing E2E suite passed (33 passed, 1 skipped as before), with page objects switched from Angular component tags to CSS classes. Deviations from the plan above, decided during the port:

- **Guards are a component, not load functions:** an `AuthGate` in the `(app)` and `(auth)` group layouts reacts to the `Session` (pattern from troop-813's hq). Pages get dependencies from context (`getAdmin()`) and pass API objects to feature components as props, so specs use fakes instead of module mocks.
- **List caches dropped:** Angular's root state services cached each list across navigation. The Svelte lists reload on every visit, so detail pages don't need to invalidate them. Analytics keeps a session-long cache, because its top-pages call is metered.
- **Behaviour fixes in the port:** a failed profile save now shows an error (Angular reported success); the tags-required check that could never fail is gone; profile Retry now refetches.
