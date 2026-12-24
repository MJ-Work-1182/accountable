// Dates read `22 Dec 2026`, times `14:05`. Close and follow-up dates are plain dates,
// read with parseISO so they never shift a day. `new Date("2026-12-22")` would read as
// UTC midnight and can show the day before.
import { addDays, differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

/** A plain date such as "2026-12-22" as a local date. */
export function parsePlainDate(iso: string): Date {
  return parseISO(iso);
}

/** Today as "YYYY-MM-DD", from the computer's clock. */
export function toPlainDate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

/** `22 Dec 2026`. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = parsePlainDate(iso.slice(0, 10));
  return isValid(date) ? format(date, "d MMM yyyy") : "";
}

/** `24 Dec` within the current year, `9 Jan 2027` otherwise. For cards and follow-ups. */
export function formatShortDate(iso: string | null | undefined, today: string): string {
  if (!iso) return "";
  const date = parsePlainDate(iso.slice(0, 10));
  if (!isValid(date)) return "";
  return date.getFullYear() === parsePlainDate(today).getFullYear()
    ? format(date, "d MMM")
    : format(date, "d MMM yyyy");
}

/** `14:05` in local time, for a moment stored in UTC. */
export function formatTime(isoMoment: string): string {
  return format(new Date(isoMoment), "HH:mm");
}

/** The local plain date of a moment stored in UTC. */
export function localDateOf(isoMoment: string): string {
  return toPlainDate(new Date(isoMoment));
}

/** `Today 14:05`, `Yesterday 16:48`, or `21 Dec 10:30`, for timelines and recent activity. */
export function formatMoment(isoMoment: string, today: string): string {
  const day = localDateOf(isoMoment);
  const gap = differenceInCalendarDays(parsePlainDate(today), parsePlainDate(day));
  const time = formatTime(isoMoment);
  if (gap === 0) return `Today ${time}`;
  if (gap === 1) return `Yesterday ${time}`;
  return `${formatShortDate(day, today)} ${time}`;
}

/** The value for an `<input type="datetime-local">`, in local time. */
export function toLocalInput(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

export function addDaysTo(iso: string, days: number): string {
  return toPlainDate(addDays(parsePlainDate(iso), days));
}

/** Whole calendar days from `today` to `iso`: negative in the past. */
export function daysFrom(today: string, iso: string): number {
  return differenceInCalendarDays(parsePlainDate(iso), parsePlainDate(today));
}
