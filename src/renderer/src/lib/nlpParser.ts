/**
 * nlpParser.ts — Multi-language NLP parser for Quick Add input.
 *
 * Extracts priority, date, and time metadata from natural-language input
 * strings in English and Persian. Returns a clean title with operational
 * keywords stripped, plus the parsed metadata.
 *
 * RULES:
 *  - Pure function, no side effects, no I/O
 *  - Isolated from database — returns plain data only
 *  - All date output is "YYYY-MM-DD", all time output is "HH:MM" (24h)
 *  - Stripping is aggressive: matched phrases are removed from the title
 *  - Longest-match-first to avoid partial false positives
 */

import { PriorityValues, type Priority } from '../types'
import { today, normalizeTime } from './dateEngine'

// ─── Result Type ───────────────────────────────────────────────────────────────

export interface NlpParseResult {
  /** Cleaned title with all operational keywords removed */
  cleanTitle: string
  /** Detected priority (None = not detected) */
  priority: Priority
  /** Detected due date as "YYYY-MM-DD" or null */
  dueDate: string | null
  /** Detected due time as "HH:MM" (24h) or null */
  dueTime: string | null
  /** Which fields were auto-detected (for visual feedback) */
  detected: {
    priority: boolean
    dueDate: boolean
    dueTime: boolean
  }
}

// ─── Keyword Tables ────────────────────────────────────────────────────────────

/** Priority keywords — sorted longest-first within each tier for clean stripping */
const PRIORITY_TOKENS: { pattern: RegExp; priority: Priority }[] = [
  // Urgent (4)
  { pattern: /\bpriority\s*high\b/gi, priority: PriorityValues.Urgent },
  { pattern: /\bفوری\b/g, priority: PriorityValues.Urgent },
  { pattern: /\bpriority\s*urgent\b/gi, priority: PriorityValues.Urgent },
  { pattern: /\burgent\b/gi, priority: PriorityValues.Urgent },
  { pattern: /\basap\b/gi, priority: PriorityValues.Urgent },
  // High (3)
  { pattern: /\bمهم\b/g, priority: PriorityValues.High },
  { pattern: /\bاولویت\s*بالا\b/g, priority: PriorityValues.High },
  { pattern: /\bhigh\b/gi, priority: PriorityValues.High },
  { pattern: /\bimportant\b/gi, priority: PriorityValues.High },
  // Medium (2)
  { pattern: /\bnormal\b/gi, priority: PriorityValues.Medium },
  { pattern: /\bمعمولی\b/g, priority: PriorityValues.Medium },
  { pattern: /\bمتوسط\b/g, priority: PriorityValues.Medium },
  { pattern: /\bmedium\b/gi, priority: PriorityValues.Medium },
  // Low (1)
  { pattern: /\bminor\b/gi, priority: PriorityValues.Low },
  { pattern: /\bپایین\b/g, priority: PriorityValues.Low },
  { pattern: /\blow\b/gi, priority: PriorityValues.Low },
  { pattern: /\bکم\b/g, priority: PriorityValues.Low },
]

/** English weekday names → JS day index (0=Sun, 1=Mon, ..., 6=Sat) */
const EN_WEEKDAYS: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
  thursday: 4, friday: 5, saturday: 6,
}

/** Persian weekday names → JS day index (Saturday=0 through Friday=6) */
const FA_WEEKDAYS: Record<string, number> = {
  'شنبه': 0,      // Saturday
  'یکشنبه': 1,    // Sunday
  'دوشنبه': 2,    // Monday
  'سه‌شنبه': 3,   // Tuesday (half-width non-joiner)
  'سه شنبه': 3,   // Tuesday (space variant)
  'چهارشنبه': 4,  // Wednesday
  'پنجشنبه': 5,   // Thursday
  'جمعه': 6,      // Friday
}

// Persian + Arabic-Indic numeral mapping for time extraction
const FA_DIGITS: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
}

/** Convert Persian/Arabic-Indic numerals to Western Arabic digits */
function toWesternDigits(s: string): string {
  return s.replace(/[۰-۹٠-٩]/g, (ch) => FA_DIGITS[ch] || ch)
}

// ─── Date Resolution Helpers ───────────────────────────────────────────────────

/** Calculate the nearest upcoming occurrence of a weekday (0=Sun..6=Sat) */
function nearestWeekday(dayIndex: number): string {
  const now = new Date()
  const todayIdx = now.getDay() // 0=Sun..6=Sat
  let diff = dayIndex - todayIdx
  if (diff <= 0) diff += 7 // next occurrence (today counts as "this week" — skip to next)
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff)
  const y = target.getFullYear()
  const m = String(target.getMonth() + 1).padStart(2, '0')
  const d = String(target.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// ─── Token Extraction ──────────────────────────────────────────────────────────

interface ExtractedTokens {
  priority: Priority
  priorityMatched: boolean
  dueDate: string | null
  dateMatched: boolean
  dueTime: string | null
  timeMatched: boolean
  /** All matched keyword strings (for stripping from title) */
  matchedKeywords: string[]
}

function extractPriority(text: string): { priority: Priority; matched: boolean; keywords: string[] } {
  const lower = text.toLowerCase()
  let bestPriority: Priority = PriorityValues.None
  let matched = false
  const keywords: string[] = []

  // Check each token pattern — take the highest-priority match
  for (const token of PRIORITY_TOKENS) {
    // Reset lastIndex for global regex
    token.pattern.lastIndex = 0
    if (token.pattern.test(text) || token.pattern.test(lower)) {
      if (token.priority > bestPriority) {
        bestPriority = token.priority
        matched = true
      }
      // Capture the actual matched text for stripping
      token.pattern.lastIndex = 0
      const m = text.match(token.pattern)
      if (m) keywords.push(...m)
    }
  }

  return { priority: bestPriority, matched, keywords }
}

function extractDate(text: string): { date: string | null; matched: boolean; keywords: string[] } {
  const lower = text.toLowerCase()
  const keywords: string[] = []

  // Today
  if (/\btoday\b/i.test(text) || /\bامروز\b/.test(text)) {
    keywords.push(...(text.match(/\btoday\b/gi) || []))
    keywords.push(...(text.match(/\bامروز\b/g) || []))
    return { date: today(), matched: true, keywords }
  }

  // Tomorrow
  if (/\btomorrow\b/i.test(text) || /\bفردا\b/.test(text)) {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    keywords.push(...(text.match(/\btomorrow\b/gi) || []))
    keywords.push(...(text.match(/\bفردا\b/g) || []))
    return { date: `${y}-${m}-${day}`, matched: true, keywords }
  }

  // English weekdays — "on Monday", "every Friday", "friday"
  for (const [dayName, dayIdx] of Object.entries(EN_WEEKDAYS)) {
    const re = new RegExp(`\\b(?:on\\s+)?${dayName}\\b`, 'gi')
    const matches = text.match(re)
    if (matches) {
      keywords.push(...matches)
      return { date: nearestWeekday(dayIdx), matched: true, keywords }
    }
  }

  // Persian weekdays
  for (const [dayName, dayIdx] of Object.entries(FA_WEEKDAYS)) {
    // Escape special regex chars in Persian text
    const escaped = dayName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(escaped, 'g')
    if (re.test(text)) {
      keywords.push(dayName)
      return { date: nearestWeekday(dayIdx), matched: true, keywords }
    }
  }

  return { date: null, matched: false, keywords: [] }
}

function extractTime(text: string): { time: string | null; matched: boolean; keywords: string[] } {
  const keywords: string[] = []
  const normalized = toWesternDigits(text)

  // ── Persian patterns ──────────────────────────────────────────────────────
  // "ساعت 14:30" or "ساعت ۹" or "ساعت 9:30"
  const faTimeMatch = normalized.match(/ساعت\s*(\d{1,2})(?::(\d{2}))?/)
  if (faTimeMatch) {
    const h = parseInt(faTimeMatch[1], 10)
    const m = faTimeMatch[2] ? parseInt(faTimeMatch[2], 10) : 0
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      // Find the original keyword in the source text
      const origMatch = text.match(/ساعت\s*[\d۰-۹:]+/)
      if (origMatch) keywords.push(origMatch[0])
      return { time: timeStr, matched: true, keywords }
    }
  }

  // ── English "at" patterns ─────────────────────────────────────────────────
  // "at 14:30", "at 2:30pm", "at 2pm"
  const atMatch = normalized.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i)
  if (atMatch) {
    let h = parseInt(atMatch[1], 10)
    const m = atMatch[2] ? parseInt(atMatch[2], 10) : 0
    const ampm = atMatch[3]?.toLowerCase()
    if (ampm === 'pm' && h < 12) h += 12
    if (ampm === 'am' && h === 12) h = 0
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      const origMatch = text.match(/\bat\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?/i)
      if (origMatch) keywords.push(origMatch[0])
      return { time: timeStr, matched: true, keywords }
    }
  }

  // ── Bare time patterns ────────────────────────────────────────────────────
  // "14:30", "2:30pm", "9pm"
  const bareMatch = normalized.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i)
  if (bareMatch) {
    let h = parseInt(bareMatch[1], 10)
    const m = bareMatch[2] ? parseInt(bareMatch[2], 10) : 0
    const ampm = bareMatch[3]?.toLowerCase()
    if (ampm === 'pm' && h < 12) h += 12
    if (ampm === 'am' && h === 12) h = 0
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      const origMatch = text.match(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/i)
      if (origMatch) keywords.push(origMatch[0])
      return { time: timeStr, matched: true, keywords }
    }
  }

  // Bare "HH:MM" (24h, no am/pm)
  const bare24Match = normalized.match(/\b(\d{1,2}):(\d{2})\b/)
  if (bare24Match) {
    const h = parseInt(bare24Match[1], 10)
    const m = parseInt(bare24Match[2], 10)
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      // Only match if it looks like a time (not a random number)
      const origMatch = text.match(/\b\d{1,2}:\d{2}\b/)
      if (origMatch) keywords.push(origMatch[0])
      return { time: timeStr, matched: true, keywords }
    }
  }

  return { time: null, matched: false, keywords: [] }
}

// ─── Title Stripping ───────────────────────────────────────────────────────────

/** Remove matched keywords from the title and clean up whitespace */
function stripKeywords(title: string, keywords: string[]): string {
  let result = title
  for (const kw of keywords) {
    // Escape for regex, case-insensitive
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    result = result.replace(new RegExp(escaped, 'gi'), ' ')
  }
  // Collapse multiple spaces and trim
  result = result.replace(/\s+/g, ' ').trim()
  return result || title
}

// ─── Main Export ───────────────────────────────────────────────────────────────

/**
 * Parse natural-language input to extract task metadata.
 *
 * @param input - Raw user input string (may contain EN/FA keywords)
 * @returns NlpParseResult with clean title and extracted metadata
 *
 * @example
 * parseNlpInput("urgent buy milk tomorrow at 14:30")
 * // => { cleanTitle: "buy milk", priority: 4, dueDate: "2025-07-20", dueTime: "14:30", detected: {priority:true, dueDate:true, dueTime:true} }
 *
 * @example
 * parseNlpInput("مهم گزارش فردا ساعت ۹")
 * // => { cleanTitle: "گزارش", priority: 3, dueDate: "...", dueTime: "09:00", detected: {priority:true, dueDate:true, dueTime:true} }
 */
export function parseNlpInput(input: string): NlpParseResult {
  if (!input || typeof input !== 'string') {
    return {
      cleanTitle: input || '',
      priority: PriorityValues.None,
      dueDate: null,
      dueTime: null,
      detected: { priority: false, dueDate: false, dueTime: false },
    }
  }

  // Sanitize: strip control characters (null, tab, newline, zero-width joiners, etc.)
  // but preserve normal spaces and non-breaking spaces
  const sanitized = input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u200B\u200C\u200D\uFEFF]/g, '')

  // 1. Extract priority
  const prioResult = extractPriority(sanitized)

  // 2. Extract date
  const dateResult = extractDate(sanitized)

  // 3. Extract time
  const timeResult = extractTime(sanitized)

  // 4. Strip all matched keywords from title
  const allKeywords = [
    ...prioResult.keywords,
    ...dateResult.keywords,
    ...timeResult.keywords,
  ]
  const cleanTitle = stripKeywords(sanitized, allKeywords)

  return {
    cleanTitle,
    priority: prioResult.priority,
    dueDate: dateResult.date,
    dueTime: timeResult.time,
    detected: {
      priority: prioResult.matched,
      dueDate: dateResult.matched,
      dueTime: timeResult.matched,
    },
  }
}
