/**
 * dateEngine — Backend version for main process.
 * Single source of truth for date normalization.
 *
 * RULE: Only "YYYY-MM-DD" or null are valid date outputs.
 * RULE: Only "HH:MM" (24-hour) or null are valid time outputs.
 */

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/
const TIME_REGEX = /^\d{2}:\d{2}$/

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

export function toYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Normalize any input into "YYYY-MM-DD" or null.
 * Backend rule: ONLY "YYYY-MM-DD" or null are valid.
 * Anything else → null (rejected, never stored).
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
    if (TIME_REGEX.test(trimmed)) return trimmed
    const parts = trimmed.split(':')
    if (parts.length >= 2) {
      const h = parseInt(parts[0], 10)
      const m = parseInt(parts[1], 10)
      if (!isNaN(h) && !isNaN(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      }
    }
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
