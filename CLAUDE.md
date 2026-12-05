# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Multi-platform doula cooperative website:

- **Firebase Backend**: Cloud Functions (TypeScript), Firestore, Authentication
- **Hugo Static Site**: Main public website with doula directory
- **Angular Members App**: Member dashboard and self-service
- **SvelteKit Admin App**: Cooperative administration app served at admin.doulacooperative.com
- **Bun**: Primary package manager, except `functions/`
- **npm for `functions/`**: install with `npm install`/`npm ci` and keep only `package-lock.json`. Never run `bun install` or `bun add` there; a `bun.lock` makes Cloud Build use the bun buildpack and fail the deploy. `bun test` and `bun run <script>.ts` are fine

## Development Commands

```bash
# Start all services (emulators, functions, Angular Members, SvelteKit Admin, Hugo)
bun start

# Individual services
bun run hugo:dev              # Hugo dev server (localhost:1313)
bun run members:start         # Angular Members dev server (localhost:4200)
bun run admin:start           # SvelteKit Admin dev server (localhost:4201)
bun run emulators:start       # Firebase emulators (Firestore:8090, Auth:9099, Functions:5001)
bun run functions:start       # Watch mode for TypeScript compilation

# Build commands
bun run build                 # Hugo production build
bun run build:search          # Build with Pagefind search index
cd members && bun run build   # Angular Members production build
cd admin && bun run build     # SvelteKit Admin production build (admin/build)
cd functions && bun run build # Compile TypeScript functions

# Linting and formatting
bun run lint                  # Run ESLint
bun run lint:fix              # Auto-fix ESLint issues
bun run format                # Format with Prettier

# Testing
cd members && bun run test                              # Run all Angular Members tests
cd members && bun run test --include path/to/spec.ts    # Run specific Members test
cd admin && bun run test                                # Run all Admin unit tests (Vitest)
cd admin && bunx vitest run path/to/File.spec.ts        # Run specific Admin test
cd admin && bun run check                               # svelte-check (fails on warnings)
cd functions && bun test                                # Run Firebase Functions tests
bun run members:e2e                                     # Run Members Playwright E2E tests
bun run admin:e2e                                       # Run Admin Playwright E2E tests
```

## End-to-end testing

Use Playwright MCP server for browser automation testing

## Architecture

### Firebase Functions (`/functions/`)

**Lazy-Loading Pattern**: All functions use dynamic imports to reduce cold start times:

```typescript
export const myFunction = onRequest(async (request, response) => {
  const { handleMyFunction } = await import("./my-function/handler.js");
  await handleMyFunction(request, response);
});
```

**Function Types**:

- **HTTP Functions** (`onRequest`): `contactUsForm`, `doulaMatchForm`, `stripeWebhook`
- **Callable Functions** (`onCall`): `claimProfile`, `readProfile`, `uploadProfileImage`, `deleteProfileImage`
- **Firestore Triggers** (`onDocumentCreated`): `emailContactForm`, `emailDoulaMatch`
- **Auth Blocking Functions** (`beforeUserCreated`): `blockingUserCreated` - creates member document and sets admin claims

**IMPORTANT**: Always use Firebase Functions v2 imports:

```typescript
// ✅ CORRECT - Use v2 imports
import { onCall, onRequest } from "firebase-functions/v2/https";
import { HttpsError } from "firebase-functions/v2/https";
import { beforeUserCreated } from "firebase-functions/v2/identity";

// ❌ WRONG - Don't use v1 imports (causes CORS issues)
import { onCall } from "firebase-functions/https";
```

**Key Patterns**:

- Always use collection constants from `src/constants/collections.ts` (never hardcode collection names)
- Use `getFirestore()` from `firebase-admin/firestore` for database access
- Functions should be idempotent unless they involve timestamps
- Handlers are in separate files (e.g., `contact-us-form/contact-us-form.ts`)

**Error Handling & Data Consistency**:

- Use custom error classes for external APIs (not string matching in catch blocks)
- When syncing between systems (Firestore + external service), throw on failure to trigger retry (ensure operations are idempotent)
- Response types must include external service sync status (e.g., `mailerliteSynced: boolean`, `warning?: string`)
- Mark cascading failures as CRITICAL severity (e.g., external API fails AND notification email fails)
- Send admin notifications for: external service failures, unexpected validation issues, production config errors

**Testing**:

- Use `initializeTest()` from `test-utils/test-setup.ts`
- HTTP functions: Import from `index.ts`, call directly (no `test.wrap()`)
- Callable functions: Import from `index.ts`, use `test.wrap()`
- Firestore triggers: Use `initializeFirestoreTriggerTest()` for handlers with external dependencies
- **All new features require tests** covering: authentication, input validation, business logic, error scenarios, and edge cases
- Security utilities (XSS prevention, auth checks) require comprehensive test coverage

### Angular Members App (`/members/`)

**Modern Angular Features**:

- Zoneless change detection (`provideZonelessChangeDetection()`)
- Standalone components (default, no need to specify)
- Signal-based APIs for reactive state
- `ChangeDetection.OnPush` for all new components

**Key Patterns**:

- Use `inject()` for dependency injection (not constructor)
- Use signals for component properties
- Avoid subscribing to observables in classes; use async pipe in templates
- Never import `CommonModule`; import only explicit modules needed
- Components never access Firebase directly; always use services
- Router has `withComponentInputBinding()` enabled for query params
- Tabs, list filters, and other controls that change what a page shows are child routes (links + `routerLinkActive`), never component signal state, so views are linkable and back-button navigable
- **Use `resource` API for reactive async data loading** - See `members/RESOURCE_PATTERN.md` for detailed guide
  - Replace manual loading/caching with declarative resource pattern
  - Automatic reactivity when signal dependencies change
  - Built-in loading/error state management

**Testing**:

- Test user behavior, not implementation details
- Setup functions must destructure parameters in signature with defaults
- Unit tests (`*.spec.ts`): Component behavior in isolation
- Integration tests (`*.integration.spec.ts`): Routing flows only
- **Firebase Timestamp in tests**: Always import from `test-utils/timestamp-mock.ts`, NEVER from `@angular/fire/firestore` (causes JIT compilation errors)
- **userEvent timing**: Always call `userEvent.setup()` AFTER `render()` to avoid ApplicationRef destroyed warnings
- **Shared test utilities**: Use `src/test-utils/` for shared mocks and test helpers to maintain DRY principles

### SvelteKit Admin App (`/admin/`)

Served at `admin.doulacooperative.com` (port 4201 locally). Contains cooperative administrative management features:

- **Dashboard**: Cooperative metrics overview (`/`)
- **Members**: Active member list and member detail management (`/members`, `/members/:id`)
- **Unclaimed Profiles**: Legacy membership records and linking (`/unclaimed`, `/unclaimed/:slug`)
- **Match Requests**: Match request intake tracking (`/match-requests`)
- **Messages**: Public contact messages tracking (`/messages`)
- **Analytics**: Cooperative analytics dashboard (`/analytics`)
- **Authentication**: Admin-only `AuthGate` in the `(app)` layout requiring `claims.admin === true` (`/sign-in`, `/forgot-password`)
- Backward compatibility redirects from `/admin/*` to `/*`

Migrated from Angular per ADR 0006 (`docs/adr/0006-migrate-angular-apps-to-sveltekit.md`). Key patterns (borrowed from troop-813's hq app):

- Svelte 5 runes, SvelteKit 3, `adapter-static` SPA (`ssr = false`); lib imports use `#lib/...` with the file extension
- Only `src/lib/firebase.ts` imports `firebase/*`; components get a `Session` (`src/lib/session/session.ts`)
- Route `+page.svelte` files stay thin: `getAdmin()` (context from the root layout) gives `{ session, request }`; build an area API (`membersApi(request)`, …) and pass it as a prop to a feature component in `src/lib/<area>/`
- All HTTP goes through `request` (`src/lib/api/http-request.ts`): adds the ID token, signs out on 401, throws `ApiError`
- Async data: `createResource()` (`src/lib/resource.svelte.ts`)
- Links and `goto` use `resolve()` with route ids, e.g. `resolve('/(app)/members/[uid]', { uid })`
- Specs (`*.spec.ts`, Vitest + jsdom + `@testing-library/svelte`) render feature components with `fakeRequest()` / `fakeSession()` from `src/lib/testing/`; no `vi.mock` of app modules

### Hugo Static Site (`/hugo/`)

- Hugo extended, latest release; local install must match `HUGO_VERSION` in `Dockerfile` (`scripts/check-hugo-version.ts` enforces it)
- Content in `/hugo/content/`
- Doula profiles managed via GitHub App integration
- Pagefind search index built with `bun run index`
- Runs on localhost:1313 during development
- **See [HUGO_GUIDE.md](/HUGO_GUIDE.md)** for environment variables and configuration details

## Testing Philosophy

**CRITICAL: What to Test**

- ✅ **Test business logic and user-facing behavior**: Test what the code does, not how it does it
- ✅ **Test through public APIs**: Use HTTP endpoints, UI interactions, and public service methods
- ✅ **Test user journeys**: Full flows from user action to expected outcome
- ❌ **Do NOT test implementation details**: Avoid testing private methods, internal state, or how services accomplish their tasks
- ❌ **Do NOT test service layer internals**: Services are implementation details of the HTTP/UI layer
- ❌ **NEVER write service layer tests**: Test only at the HTTP API boundary (routes) or UI layer. Service methods should be mocked in route tests.

**FORBIDDEN: Firebase Emulators in Tests**

- ❌ **NEVER use Firestore emulator in new tests** - tests must not depend on emulator state
- ❌ **NEVER use Functions emulator in new tests** - test HTTP endpoints directly or mock responses
- ✅ **Auth emulator is acceptable** for E2E tests only (for signing in real users)
- ✅ **Mock all API responses** in E2E tests using `page.route()`
- ✅ **Unit test business logic** without external dependencies

**Rationale**:

- Emulator-based tests are slow, flaky, and test infrastructure instead of business logic
- They create coupling between tests and database schema/state
- They make tests harder to maintain and debug
- Auth emulator exception: necessary for testing authenticated user flows in browser

**Example - Bad (Emulator-Dependent)**:

```typescript
// ❌ DON'T: Test depends on Firestore emulator state
test('claim profile updates member document', async () => {
  const firestore = getFirestore();
  await firestore.collection('members').doc('user-123').set({...});
  await claimProfile({ uid: 'user-123' });
  const doc = await firestore.collection('members').doc('user-123').get();
  expect(doc.data()?.membershipActive).toBe(true);
});
```

**Example - Good (Behavior Testing)**:

```typescript
// ✅ DO: Test the HTTP endpoint behavior
test('POST /api/profiles/claim returns success', async () => {
  const response = await fetch('/api/profiles/claim', {
    method: 'POST',
    headers: { Authorization: 'Bearer valid-token' }
  });
  expect(response.status).toBe(200);
  const data = await response.json();
  expect(data.status).toBe('success');
});

// ✅ DO: E2E test user journey with mocked API
test('user can claim profile', async ({ authenticatedUserPage }) => {
  await authenticatedUserPage.route('**/api/profiles/me/claim', async (route) => {
    await route.fulfill({
      status: 200,
      body: JSON.stringify({ status: 'success', data: {...} })
    });
  });
  await authenticatedUserPage.goto('/claim-profile');
  await authenticatedUserPage.getByRole('button', { name: 'Claim Profile' }).click();
  await expect(authenticatedUserPage.getByText('Profile claimed!')).toBeVisible();
});
```

## Code Style

**TypeScript**:

- Use destructuring imports: `import { method } from 'package'`
- Prefer object lookup maps over switch statements
- Always check for and fix lint errors after adding new code

## Firebase Configuration

Hosting targets: `main-site` (Hugo), `members-site` (Angular Members), `admin-site` (SvelteKit Admin, `admin/build`)
Emulator ports: Auth:9099, Functions:5001, Firestore:8090

## Testing Accounts

For local development with Firebase emulators (Auth, Firestore, Functions):

- **webmaster@doulacooperative.com** / `test1234`
  - Admin account for cooperative management
  - Has member record but NOT a doula member (no public profile)
  - Used for administrative tasks and testing

For Stripe subscription testing (both local and deployed):

- **test-new-member@doulacooperative.com**
  - For testing new member sign-up flow
  - Use for checkout with test card `4242 4242 4242 4242`
  - Forwards to admin's inbox

- **test-existing-member@doulacooperative.com**
  - For testing renewal/existing user flow
  - Create initial member, then test re-subscription
  - Forwards to admin's inbox

## External Integrations

- **Stripe**: Webhook handler for subscription management
- **Mailgun**: Email sending via `MAILGUN_API_KEY` secret
- **GitHub App**: Profile management via `GITHUB_APP_ID`, `GITHUB_PRIVATE_KEY`, `GITHUB_INSTALLATION_ID`
- bun runs typescript files natively, do not ever suggest using tsx
- deployments are the responsibility of CI or the user, do not deploy any applications
- don't use nested ternaries
- there should only be one exported function per module (file)

## Agent skills

### Issue tracker

Issues and PRDs are tracked in GitHub Issues for `markgoho/doula-cooperative`. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the default five-role triage label vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

Use a multi-context layout for functions APIs, members app, and Hugo static site. See `docs/agents/domain.md`.
