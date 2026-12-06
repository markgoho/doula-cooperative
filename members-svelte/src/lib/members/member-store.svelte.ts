// The signed-in user and their Member document, shared by the header, the
// verification banner and every page (replaces Angular's root AuthService +
// MembershipService state). Create it during component init (root layout).
import { untrack } from 'svelte';
import type { Session, SignedInUser } from '../session/session';
import type { Member } from '../types/member';

export interface MemberStore {
  /** undefined until the session reports in, then the user or null when signed out. */
  readonly user: SignedInUser | null | undefined;
  /** The Member document; undefined while loading, signed out, or when none exists yet. */
  readonly value: Member | undefined;
  readonly error: unknown;
  readonly loading: boolean;
  /** Loads the Member document again (after a change), keeping the current one visible. */
  reload(): void;
}

/**
 * `loadMember` fetches the document for a uid (undefined when it doesn't exist).
 * The document reloads only when the uid changes, not on every ID token
 * refresh, since loading forces one to pick up new role claims.
 */
export function createMemberStore(
  session: Session,
  loadMember: (uid: string) => Promise<Member | undefined>,
): MemberStore {
  let user = $state<SignedInUser | null | undefined>(undefined);
  let uid = $state<string | undefined>(undefined);
  let value = $state<Member | undefined>(undefined);
  let error = $state<unknown>(undefined);
  let loading = $state(false);
  let reloads = $state(0);
  let latest = 0;

  // untrack: the callback may run synchronously inside this effect, and must
  // not make it depend on uid (which would resubscribe on every sign-in/out).
  $effect(() =>
    session.onChange((next) =>
      untrack(() => {
        user = next;
        if (next?.uid !== uid) uid = next?.uid;
      }),
    ),
  );

  async function refreshRoleClaims(): Promise<void> {
    // A token refresh lets the server see role claims granted since sign-in
    // (e.g. Referral Coordinator). Not fatal: the request uses the cached token.
    try {
      await session.idToken(true);
    } catch (failure) {
      console.warn('ID token refresh failed; using cached token:', failure);
    }
  }

  $effect(() => {
    void reloads;
    const current = uid;
    const seq = ++latest;
    error = undefined;
    if (!current) {
      value = undefined;
      loading = false;
      return;
    }
    loading = true;
    refreshRoleClaims()
      .then(() => loadMember(current))
      .then(
        (member) => {
          if (seq !== latest) return;
          value = member;
          loading = false;
        },
        (failure: unknown) => {
          if (seq !== latest) return;
          error = failure;
          loading = false;
        },
      );
  });

  return {
    get user() {
      return user;
    },
    get value() {
      return value;
    },
    get error() {
      return error;
    },
    get loading() {
      return loading;
    },
    reload() {
      reloads++;
    },
  };
}
