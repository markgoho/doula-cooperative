// Replaces Angular's DatePipe formats used by the match request and message pages.
const FORMATS: Record<DateFormat, Intl.DateTimeFormat> = {
  // 'MMM d, yyyy' → Mar 15, 2025
  short: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
  // 'MMMM d, yyyy' → March 15, 2025
  long: new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
  // 'MMM d, yyyy, h:mm a' → Mar 15, 2025, 9:00 AM
  dateTime: new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }),
};

export type DateFormat = 'short' | 'long' | 'dateTime';

export function formatDate(value: Date | string, format: DateFormat): string {
  // ICU puts a narrow no-break space before AM/PM; DatePipe used a plain space.
  return FORMATS[format].format(new Date(value)).replaceAll(' ', ' ');
}
