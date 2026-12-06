import { redirect } from '@sveltejs/kit';

// Unknown paths go to sign-in (and on to /membership when signed in).
export function load() {
  redirect(307, '/sign-in');
}
