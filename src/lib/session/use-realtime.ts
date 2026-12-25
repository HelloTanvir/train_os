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

    const supabase = supabaseBrowser()
    let channel: ReturnType<typeof supabase.channel> | undefined
    let cancelled = false

    /*
     * The token has to be in place before the channel joins. On a fresh page load it is still
     * being read from the cookie, and a channel that joins without it joins as `anon`: the
     * subscription succeeds, RLS drops every row, and nothing says so.
     */
    void supabase.realtime.setAuth().then(() => {
      if (cancelled) return

      channel = supabase
        .channel(`ledger:${table}:${filter}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table, filter },
          (payload: { new?: unknown; old?: unknown }) =>
            onChange((payload.new ?? payload.old ?? {}) as Record<string, unknown>),
        )
        .subscribe()
    })

    return () => {
      cancelled = true
      if (channel) void supabase.removeChannel(channel)
    }
  }, [table, filter, enabled, onChange])
}
