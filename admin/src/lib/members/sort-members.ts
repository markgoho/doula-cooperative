import type { ApiMemberResponse } from '../api-types/api-member-response';
import type { SortDirection } from '../shared/table-sort-state.svelte';

export type MemberSortColumn = 'name' | 'email' | 'membership' | 'created';

const COMPARATORS: Record<
  MemberSortColumn,
  (a: ApiMemberResponse, b: ApiMemberResponse) => number
> = {
  name: (a, b) => (a.name?.toLowerCase() || '').localeCompare(b.name?.toLowerCase() || ''),
  email: (a, b) => a.email.toLowerCase().localeCompare(b.email.toLowerCase()),
  // Active members first.
  membership: (a, b) => Number(b.membershipActive ?? false) - Number(a.membershipActive ?? false),
  // ISO 8601 strings sort lexicographically.
  created: (a, b) => a.createdAt.localeCompare(b.createdAt),
};

export function sortMembers(
  members: readonly ApiMemberResponse[],
  column: MemberSortColumn,
  direction: SortDirection,
): ApiMemberResponse[] {
  const compare = COMPARATORS[column];
  const sign = direction === 'asc' ? 1 : -1;
  return members.toSorted((a, b) => sign * compare(a, b));
}
