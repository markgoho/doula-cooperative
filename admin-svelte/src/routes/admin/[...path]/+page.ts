import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// Backward compatibility: /admin/* moved to /*.
export const load: PageLoad = ({ params, url }) => {
  redirect(308, `/${params.path}${url.search}`);
};
