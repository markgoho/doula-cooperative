import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';

// `/referrals` opens the Open filter.
export function load() {
  redirect(307, resolve('/(app)/referrals/[filter=referralFilter]', { filter: 'open' }));
}
