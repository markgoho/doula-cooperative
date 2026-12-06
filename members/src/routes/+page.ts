import { redirect } from '@sveltejs/kit';

// `/` goes to sign-in; the sign-in gate sends a signed-in user on to /membership.
export function load() {
  redirect(307, '/sign-in');
}
