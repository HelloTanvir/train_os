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
