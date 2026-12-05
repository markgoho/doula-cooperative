import type { SortDirection } from '../shared/table-sort-state.svelte';
import type { Message } from '../types/admin.types';

export type MessageSortColumn = 'name' | 'submitted';

const COMPARATORS: Record<MessageSortColumn, (a: Message, b: Message) => number> = {
  name: (a, b) =>
    (a.contactName?.toLowerCase() || '').localeCompare(b.contactName?.toLowerCase() || ''),
  submitted: (a, b) => new Date(a.submitted).getTime() - new Date(b.submitted).getTime(),
};

export function sortMessages(
  messages: Message[],
  column: MessageSortColumn,
  direction: SortDirection,
): Message[] {
  const compare = COMPARATORS[column];
  const sign = direction === 'asc' ? 1 : -1;
  return messages.toSorted((a, b) => sign * compare(a, b));
}
