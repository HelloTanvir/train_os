'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { TextInput } from '@/components/ledger/field'
import { libraryHref, type LibrarySearch } from '@/lib/validation/library'

const DEBOUNCE_MS = 250

/**
 * Search lives in the URL, so typing navigates rather than fetching. The server component
 * re-renders with the new page of rows and no client-side cache has to exist.
 *
 * Debounced because every keystroke is a database query otherwise, and it is a nine-hundred
 * row table.
 */
export function LibrarySearchBox({ search }: { search: LibrarySearch }) {
  const router = useRouter()
  const [value, setValue] = useState(search.q ?? '')
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    const trimmed = value.trim()
    if (trimmed === (search.q ?? '')) return

    const timer = setTimeout(() => {
      startTransition(() => {
        router.replace(libraryHref(search, { q: trimmed || undefined, page: 1 }))
      })
    }, DEBOUNCE_MS)

    return () => clearTimeout(timer)
  }, [value, search, router])

  return (
    <div className="relative">
      <label htmlFor="library-search" className="sr-only">
        Search exercises
      </label>
      <TextInput
        id="library-search"
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search 900 exercises"
        autoComplete="off"
      />
      <span
        aria-live="polite"
        className="text-faint absolute top-1/2 right-3 -translate-y-1/2 text-[10px] tracking-[0.1em] uppercase"
      >
        {isPending ? 'Searching' : ''}
      </span>
    </div>
  )
}
