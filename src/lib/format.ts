/** `FRONT_DELT` becomes `Front delt`. Enum members are shouted; the interface is not. */
export function humanise(value: string): string {
  const words = value.toLowerCase().replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Seconds as `2:30`, for the rest timer and session durations. */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`
}

/** Trims a trailing `.0` so 12 sets reads as 12 and 12.5 stays 12.5. */
export function formatSets(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

/** `28 Dec 2026`. Pinned to UTC, so the server's own time zone never decides the day. */
export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/** `A`, `A and B`, `A, B and C`. */
export function joinNames(names: readonly string[]): string {
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
    : (names[0] ?? '')
}
