import { redirect } from '@sveltejs/kit';

// Sign-up is closed: new members join through the public site.
export function load() {
  redirect(307, '/sign-in?message=signup-disabled');
}
