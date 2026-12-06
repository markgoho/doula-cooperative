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

## Members cutover (2026-12-06)

The Members app cut over: `members/` is now the SvelteKit app (built to `members/build`), and no Angular remains in the repo. The existing E2E suite passed (25 of 25), with only the dev-server command changed. It follows the Admin patterns: `getMembers()` gives `{ session, request, member }`, where `member` is a store of the signed-in user and their Member document, shared by the header, the verification banner and every page. Decisions made during the port:

- **Gates:** the `(app)` gate keeps the requested page as `returnUrl`. The `(auth)` gate decides only once, when the session first reports in, as Angular's `canActivate` did, so signing in doesn't race the sign-in page's own navigation. `/auth-actions` sits outside both gates so emailed links keep working.
- **Page-scoped state:** the create-profile wizard's state lives in context from the `profile/create` layout, and the Referral detail cache in context from the inbox layout. Each is dropped when its layout unmounts, and the detail cache holds revealed requester contact details.
- **Behaviour changes:**
  - Each profile page loads the profile itself, where Angular shared one cached copy. "Loading your profile..." now shows briefly on `/profile/image` and after the wizard's Finish.
  - The edit form's "select at least one service" message is gone; it could never show. The wizard's tags step still requires a service.
  - Unknown paths redirect to `/sign-in` (Angular rendered an empty page).
