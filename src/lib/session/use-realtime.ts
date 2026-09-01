'use client'

import { useEffect } from 'react'
import { supabaseBrowser } from '@/lib/auth/supabase-browser'

/**
 * Watches one row set over Supabase Realtime and calls back when it changes.
 *
 * Realtime rides on the RLS policies, which is why only three tables are published and why
 * this can filter by session or user id without leaking: Postgres evaluates the same policy
 * for the subscription that it would for a query.
 *
 * The connection failing is not an error worth surfacing. The session already works offline
 * and the queue already retries; a second device seeing a set a few seconds late is a much
 * smaller problem than a banner in the middle of a set.
 */
export function useRealtimeRows(input: {
  table: 'SetLog' | 'Session' | 'Program'
  filter: string
  enabled?: boolean
  onChange: (row: Record<string, unknown>) => void
}) {
  const { table, filter, onChange } = input
  const enabled = input.enabled ?? true

  useEffect(() => {
    if (!enabled) return

    const channel = supabaseBrowser()
      .channel(`ledger:${table}:${filter}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter },
        (payload: { new?: unknown; old?: unknown }) =>
          onChange((payload.new ?? payload.old ?? {}) as Record<string, unknown>),
      )
      .subscribe()

    return () => {
      void supabaseBrowser().removeChannel(channel)
    }
  }, [table, filter, enabled, onChange])
}
