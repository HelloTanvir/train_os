'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'

const MUTED_KEY = 'ledger:rest-alert:muted'

/** Read before storage, so a browser refusing site data still honours the choice. */
let chosen: boolean | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function isMuted(): boolean {
  if (chosen !== null) return chosen
  try {
    return localStorage.getItem(MUTED_KEY) === 'yes'
  } catch {
    return false
  }
}

/** Whether rest ends silently. Remembered on this phone, like the bar for each lift. */
export function useRestAlertMuted(): [boolean, (muted: boolean) => void] {
  const muted = useSyncExternalStore(subscribe, isMuted, () => false)

  const setMuted = useCallback((next: boolean) => {
    chosen = next
    try {
      localStorage.setItem(MUTED_KEY, next ? 'yes' : 'no')
    } catch {
      // Held in memory above.
    }
    for (const listener of listeners) listener()
  }, [])

  return [muted, setMuted]
}

let audio: AudioContext | null = null

/**
 * Gets sound ready. Must be called from a tap: browsers refuse sound that does not start from
 * one, and rest ends minutes after the last.
 */
export function prepareRestSound(): void {
  if (isMuted()) return
  try {
    audio ??= new AudioContext()
    // Also after the first time: a phone call or a locked screen suspends it.
    if (audio.state !== 'running') audio.resume().catch(() => {})
  } catch {
    // No sound here. The timer still shows that rest is up.
  }
}

/** Two short beeps and two short pulses, each only where the browser allows it. */
export function alertRestUp(): void {
  if (isMuted()) return
  navigator.vibrate?.([200, 100, 200])
  // Never declared as media playback, which would pause the user's music on every rest. The
  // cost is that an iPhone's silent switch mutes it.
  if (audio?.state !== 'running') return
  beep(audio, audio.currentTime)
  beep(audio, audio.currentTime + 0.25)
}

function beep(context: AudioContext, at: number): void {
  const oscillator = context.createOscillator()
  const volume = context.createGain()
  oscillator.frequency.value = 880
  // Ramped at both ends, because a tone cut off square clicks.
  volume.gain.setValueAtTime(0, at)
  volume.gain.linearRampToValueAtTime(0.5, at + 0.01)
  volume.gain.setValueAtTime(0.5, at + 0.14)
  volume.gain.linearRampToValueAtTime(0, at + 0.16)
  oscillator.connect(volume).connect(context.destination)
  oscillator.start(at)
  oscillator.stop(at + 0.16)
}

/** Keeps the screen on while active, since a locked phone stops the timer that would alert. */
export function useScreenOn(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return

    let lock: WakeLockSentinel | null = null
    let stopped = false

    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const granted = await navigator.wakeLock.request('screen')
        if (stopped) await granted.release()
        else lock = granted
      } catch {
        // Refused, for example on low battery. The screen dims as it normally would.
      }
    }

    void request()
    // The browser drops the lock when the page is hidden and does not give it back.
    document.addEventListener('visibilitychange', request)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [active])
}
