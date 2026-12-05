import type { SortDirection } from '../shared/table-sort-state.svelte';
import type { MatchRequest } from '../types/admin.types';
import { isValidDueDate, parseDueDate } from './match-request.utilities';

export type MatchRequestSortColumn = 'name' | 'dueDate' | 'submitted';

type Compare = (a: MatchRequest, b: MatchRequest) => number;

const compareDueDates: Compare = (a, b) => {
  const isAValid = isValidDueDate(a.estimatedDueDate);
  const isBValid = isValidDueDate(b.estimatedDueDate);
  // Invalid dates sort after valid dates (before the direction flip).
  if (isAValid && isBValid) {
    return parseDueDate(a.estimatedDueDate).getTime() - parseDueDate(b.estimatedDueDate).getTime();
  }
  if (isAValid) return -1;
  if (isBValid) return 1;
  return 0;
};

const COMPARATORS: Record<MatchRequestSortColumn, Compare> = {
  name: (a, b) => (a.name?.toLowerCase() || '').localeCompare(b.name?.toLowerCase() || ''),
  dueDate: compareDueDates,
  submitted: (a, b) => new Date(a.submitted).getTime() - new Date(b.submitted).getTime(),
};

export function sortMatchRequests(
  requests: MatchRequest[],
  column: MatchRequestSortColumn,
  direction: SortDirection,
): MatchRequest[] {
  const compare = COMPARATORS[column];
  const sign = direction === 'asc' ? 1 : -1;
  return requests.toSorted((a, b) => sign * compare(a, b));
}
