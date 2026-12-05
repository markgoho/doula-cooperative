import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// Unknown paths go to the dashboard.
export const load: PageLoad = () => {
  redirect(307, '/');
};
