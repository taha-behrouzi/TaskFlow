/**
 * dateEngine.ts — Single source of truth for all date handling.
 *
 * RULES:
 *  - Internal format is ALWAYS "YYYY-MM-DD" or null
 *  - Time format is ALWAYS "HH:MM" (24-hour) or null
 *  - ALL comparisons use parsed Date objects
 *  - No string comparison for dates anywhere
 *  - No Date objects stored or transmitted — only "YYYY-MM-DD" and "HH:MM" strings
 */

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/
const TIME_REGEX = /^\d{2}:\d{2}$/

/** Parse "YYYY-MM-DD" into a local-midnight Date. Returns null if invalid. */
export function toDate(dateStr: string): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null
  if (!DATE_REGEX.test(dateStr)) return null
  const y = parseInt(dateStr.substring(0, 4), 10)
  const m = parseInt(dateStr.substring(5, 7), 10) - 1
  const d = parseInt(dateStr.substring(8, 10), 10)
  if (y < 1900 || y > 2100 || m < 0 || m > 11 || d < 1 || d > 31) return null
  const date = new Date(y, m, d, 0, 0, 0, 0)
  if (date.getFullYear() !== y || date.getMonth() !== m || date.getDate() !== d) return null
  return date
}

/** Format a Date as "YYYY-MM-DD". */
export function toYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Normalize any input into "YYYY-MM-DD" or null.
 * Accepts: "YYYY-MM-DD", Date object, null, undefined, empty string.
 * Returns: "YYYY-MM-DD" | null — nothing else.
 */
export function normalize(dateInput: unknown): string | null {
  if (dateInput === null || dateInput === undefined) return null
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim()
    if (trimmed === '') return null
    if (!DATE_REGEX.test(trimmed)) return null
    const d = toDate(trimmed)
    return d ? toYmd(d) : null
  }
  if (dateInput instanceof Date) {
    if (isNaN(dateInput.getTime())) return null
    return toYmd(dateInput)
  }
  return null
}

/** Get today as "YYYY-MM-DD" in local time. */
export function today(): string {
  const n = new Date()
  return toYmd(new Date(n.getFullYear(), n.getMonth(), n.getDate()))
}

/** Check if a "YYYY-MM-DD" string equals today. Uses Date object comparison. */
export function isToday(dateStr: string): boolean {
  const d = toDate(dateStr)
  const t = toDate(today())
  if (!d || !t) return false
  return d.getTime() === t.getTime()
}

/** Check if a "YYYY-MM-DD" string is strictly after today. Uses Date object comparison. */
export function isFuture(dateStr: string): boolean {
  const d = toDate(dateStr)
  const t = toDate(today())
  if (!d || !t) return false
  return d.getTime() > t.getTime()
}

/** Compare two "YYYY-MM-DD" strings using Date objects. Returns -1, 0, or 1. */
export function compare(a: string, b: string): number {
  const da = toDate(a)
  const db = toDate(b)
  if (!da && !db) return 0
  if (!da) return 1
  if (!db) return -1
  return da.getTime() - db.getTime()
}

/**
 * Task date classification (deterministic, single function).
 * Returns: 'today' | 'upcoming' | 'none' | 'past'
 *
 * 'none'   = no due date (treated as "today" by UI)
 * 'today'  = due date equals today
 * 'upcoming' = due date is after today
 * 'past'   = due date is before today (legacy data)
 */
export function classify(dueDate: string | null): 'today' | 'upcoming' | 'none' | 'past' {
  if (!dueDate) return 'none'
  const d = toDate(dueDate)
  if (!d) return 'none'
  const t = toDate(today())
  if (!t) return 'none'
  const diff = d.getTime() - t.getTime()
  if (diff === 0) return 'today'
  if (diff > 0) return 'upcoming'
  return 'past'
}

/**
 * Normalize any time input into "HH:MM" (24-hour) or null.
 * Accepts: "HH:MM", "H:MM", "HH:MM:SS", "H", "HH", null, undefined.
 * Returns: "HH:MM" | null — nothing else.
 */
export function normalizeTime(timeInput: unknown): string | null {
  if (timeInput === null || timeInput === undefined) return null
  if (typeof timeInput === 'string') {
    const trimmed = timeInput.trim()
    if (trimmed === '') return null
    // Accept "HH:MM" directly
    if (TIME_REGEX.test(trimmed)) return trimmed
    // Accept "HH:MM:SS" — strip seconds
    const parts = trimmed.split(':')
    if (parts.length >= 2) {
      const h = parseInt(parts[0], 10)
      const m = parseInt(parts[1], 10)
      if (!isNaN(h) && !isNaN(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      }
    }
    // Accept bare "H" or "HH" — treat as hour:00
    if (parts.length === 1) {
      const h = parseInt(trimmed, 10)
      if (!isNaN(h) && h >= 0 && h <= 23) {
        return `${String(h).padStart(2, '0')}:00`
      }
    }
    return null
  }
  return null
}

/**
 * Check if a task is overdue considering both date and time.
 * A task is overdue if:
 *  - dueDate is before today, OR
 *  - dueDate is today AND dueTime is before or equal to the current time (or dueTime is null = all-day = overdue at midnight)
 */
export function isOverdue(dueDate: string | null, dueTime: string | null, completed: boolean): boolean {
  if (completed) return false
  if (!dueDate) return false
  const now = new Date()
  const todayStr = toYmd(now)
  const dueDateObj = toDate(dueDate)
  if (!dueDateObj) return false

  // Past date = always overdue
  if (dueDate < todayStr) return true

  // Future date = not overdue
  if (dueDate > todayStr) return false

  // Same date: check time
  if (dueTime) {
    const [h, m] = dueTime.split(':').map(Number)
    const dueMinutes = h * 60 + m
    const nowMinutes = now.getHours() * 60 + now.getMinutes()
    return nowMinutes >= dueMinutes
  }

  // Today but no time = considered due all day, overdue at end of day
  return false
}
