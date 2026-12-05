const FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/** "Jan 5, 2025" in local time (Angular's `date: 'MMM d, yyyy'`), or "—" when there is no date. */
export function formatDate(value: Date | undefined): string {
  return value ? FORMAT.format(value) : '—';
}
