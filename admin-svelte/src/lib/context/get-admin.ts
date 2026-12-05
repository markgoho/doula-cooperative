import { getContext } from 'svelte';
import { ADMIN_CONTEXT_KEY, type AdminContext } from './admin-context';

export function getAdmin(): AdminContext {
  const admin = getContext<AdminContext | undefined>(ADMIN_CONTEXT_KEY);
  if (!admin) throw new Error('getAdmin: no provideAdmin() in a parent layout');
  return admin;
}
