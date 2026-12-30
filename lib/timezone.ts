import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale/es'

export const PR_TIMEZONE = 'America/Puerto_Rico'

const prDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: PR_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const prLongDateFormatter = new Intl.DateTimeFormat('es-PR', {
  timeZone: PR_TIMEZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const prFullDateFormatter = new Intl.DateTimeFormat('es-PR', {
  timeZone: PR_TIMEZONE,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const prShortDateFormatter = new Intl.DateTimeFormat('es-PR', {
  timeZone: PR_TIMEZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const prDateTimeFormatter = new Intl.DateTimeFormat('es-PR', {
  timeZone: PR_TIMEZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

/** Returns the current calendar date in Puerto Rico (America/Puerto_Rico, AST UTC-4) as YYYY-MM-DD. */
export function getTodayInPR(now: Date = new Date()): string {
  return prDateFormatter.format(now)
}

/** Adds `days` calendar days to a YYYY-MM-DD string without DST/UTC shift. */
export function addDaysToDateString(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number)
  if (!year || !month || !day) return dateStr
  const noonUtc = new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0))
  return prDateFormatter.format(noonUtc)
}

/** Quick preset follow-up dates anchored to Puerto Rico local calendar. */
export function getQuickFollowUpDates(now: Date = new Date()) {
  const today = getTodayInPR(now)
  return {
    today,
    tomorrow: addDaysToDateString(today, 1),
    inThreeDays: addDaysToDateString(today, 3),
    nextWeek: addDaysToDateString(today, 7),
  }
}

/** Converts a YYYY-MM-DD string to a noon-UTC Date so formatting in America/Puerto_Rico never shifts day. */
function dateStringToSafeDate(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim())
  if (!match) return null
  const [, y, m, d] = match
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 12, 0, 0))
}

/** Formats a header date in natural Puerto Rico Spanish (e.g., "jueves, 17 de diciembre"). */
export function formatHeaderDatePR(now: Date = new Date()): string {
  const text = prLongDateFormatter.format(now)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Formats a YYYY-MM-DD or ISO date string in Puerto Rico Spanish. */
export function formatDatePR(value: string | Date, style: 'full' | 'short' = 'full'): string {
  const date =
    value instanceof Date
      ? value
      : dateStringToSafeDate(value) ?? new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return style === 'short'
    ? prShortDateFormatter.format(date)
    : prFullDateFormatter.format(date)
}

/** Formats an ISO timestamp in Puerto Rico local time (AST, UTC-4). */
export function formatDateTimePR(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return prDateTimeFormatter.format(date)
}

/** Formats relative time in Spanish ("hace 3 días"). */
export function formatRelativeTimeES(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return formatDistanceToNow(date, { addSuffix: true, locale: es })
}
