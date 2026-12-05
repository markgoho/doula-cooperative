// Replaces the Angular DatePipe formats the member pages use, in local time.
const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const TIME = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

const FORMATTERS: Record<MemberDateFormat, (date: Date) => string> = {
  // 'MMM d, yyyy' → Jan 15, 2024
  date: (date) => DATE.format(date),
  // 'MMM d, yyyy h:mm a' → Jan 15, 2024 10:30 AM (ICU's narrow no-break space becomes a plain one)
  dateTime: (date) => `${DATE.format(date)} ${TIME.format(date).replaceAll(' ', ' ')}`,
};

export type MemberDateFormat = 'date' | 'dateTime';

export function formatMemberDate(value: string, format: MemberDateFormat): string {
  return FORMATTERS[format](new Date(value));
}
