/** Opening hours: "start-end" local-hour ranges joined by commas, e.g. "23-4" or "12-14,20-24". */
export interface OpenHours {
  ranges: ReadonlyArray<readonly [start: number, end: number]>
  timeZone: string
}

const STEP_MS = 15 * 60 * 1000
const LOOKAHEAD_STEPS = (48 * 60 * 60 * 1000) / STEP_MS

/** Returns null (always open) for an empty spec; throws on a malformed one so misconfiguration fails loudly. */
export function parseOpenHours(spec: string | undefined, timeZone: string): OpenHours | null {
  const trimmed = spec?.trim()
  if (!trimmed) return null
  const ranges = trimmed.split(',').map((part) => {
    const match = /^(\d{1,2})-(\d{1,2})$/.exec(part.trim())
    const start = Number(match?.[1])
    const end = Number(match?.[2])
    if (!match || start > 23 || end > 24 || start === end) {
      throw new Error(`Invalid OPEN_HOURS range "${part}"`)
    }
    return [start, end] as const
  })
  // Validates the zone eagerly; throws RangeError for unknown zones.
  formatterFor(timeZone)
  return { ranges, timeZone }
}

const formatters = new Map<string, Intl.DateTimeFormat>()
function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' })
    formatters.set(timeZone, formatter)
  }
  return formatter
}

/** Display text such as "23:00–04:00" or "12:00–14:00、20:00–24:00"; null when always open. */
export function describeOpenHours(hours: OpenHours | null): string | null {
  if (!hours) return null
  return hours.ranges
    .map((range) => range.map((h) => `${String(h).padStart(2, '0')}:00`).join('–'))
    .join('、')
}

export function localHour(ts: number, timeZone: string): number {
  const hour = formatterFor(timeZone).formatToParts(ts).find((p) => p.type === 'hour')
  return Number(hour?.value)
}

export function isOpen(hours: OpenHours | null, ts: number): boolean {
  if (!hours) return true
  const h = localHour(ts, hours.timeZone)
  return hours.ranges.some(([start, end]) => (start < end ? h >= start && h < end : h >= start || h < end))
}

/** Start of the period `ts` is in: the latest quarter-hour instant at or before `ts` with no change since; null if it never changes. */
export function previousTransition(hours: OpenHours | null, ts: number): number | null {
  if (!hours) return null
  const current = isOpen(hours, ts)
  let t = Math.floor(ts / STEP_MS) * STEP_MS
  for (let i = 0; i < LOOKAHEAD_STEPS; i++, t -= STEP_MS) {
    if (isOpen(hours, t - STEP_MS) !== current) return t
  }
  return null
}

/** First quarter-hour instant after `ts` where the open state differs from now; null if it never changes. */
export function nextTransition(hours: OpenHours | null, ts: number): number | null {
  if (!hours) return null
  const current = isOpen(hours, ts)
  let t = Math.floor(ts / STEP_MS) * STEP_MS + STEP_MS
  for (let i = 0; i < LOOKAHEAD_STEPS; i++, t += STEP_MS) {
    if (isOpen(hours, t) !== current) return t
  }
  return null
}
