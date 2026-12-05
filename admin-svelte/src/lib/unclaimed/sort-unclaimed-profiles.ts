import type { SortDirection } from '../shared/table-sort-state.svelte';
import type { UnclaimedProfile } from '../types/admin.types';

export type UnclaimedProfileSortColumn = 'name' | 'email' | 'hasProfile' | 'nextPayment';

type Compare = (a: UnclaimedProfile, b: UnclaimedProfile) => number;

const COMPARE: Record<UnclaimedProfileSortColumn, Compare> = {
  name: (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
  email: (a, b) => a.email.toLowerCase().localeCompare(b.email.toLowerCase()),
  // Ascending puts profiles with a public doula profile first.
  hasProfile: (a, b) => Number(!!b.slug) - Number(!!a.slug),
  nextPayment: (a, b) => (a.nextPayment?.getTime() ?? 0) - (b.nextPayment?.getTime() ?? 0),
};

export function sortUnclaimedProfiles(
  profiles: readonly UnclaimedProfile[],
  column: UnclaimedProfileSortColumn,
  direction: SortDirection,
): UnclaimedProfile[] {
  const compare = COMPARE[column];
  const sign = direction === 'asc' ? 1 : -1;
  return profiles.toSorted((a, b) => sign * compare(a, b));
}
