import { getContext } from 'svelte';
import { MEMBERS_CONTEXT_KEY, type MembersContext } from './members-context';

export function getMembers(): MembersContext {
  const members = getContext<MembersContext | undefined>(MEMBERS_CONTEXT_KEY);
  if (!members) throw new Error('getMembers: no provideMembers() in a parent layout');
  return members;
}
