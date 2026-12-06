// Route param matchers (SvelteKit 3 reads `params` from src/params).
import { defineParams } from '@sveltejs/kit/params';
import { referralFilter } from './referralFilter.ts';

export const params = defineParams({ referralFilter });
