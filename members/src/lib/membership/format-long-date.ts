// Angular DatePipe 'MMMM d, yyyy' (January 15, 2024), in local time.
const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

export function formatLongDate(date: Date): string {
  return LONG_DATE.format(date);
}
