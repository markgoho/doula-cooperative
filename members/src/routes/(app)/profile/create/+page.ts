import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';

// The wizard starts at its first step.
export function load() {
  redirect(307, resolve('/(app)/profile/create/personal'));
}
