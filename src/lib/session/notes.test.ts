import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveLiftNoteAction } from '@/lib/program/lift-actions'
import { readUnsentNote, saveNote, sendNotes } from './notes'

vi.mock('@/lib/program/lift-actions', () => ({ saveLiftNoteAction: vi.fn() }))
const server = vi.mocked(saveLiftNoteAction)
const note = { userId: 'me', exerciseId: 'row', text: 'Seat 4' }

describe('notes written with no signal', () => {
  beforeEach(async () => {
    server.mockReset().mockResolvedValue()
    await sendNotes('me')
    server.mockClear()
  })

  it('waits on the phone, and is sent once', async () => {
    server.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await saveNote(note)
    expect(await readUnsentNote('me', 'row')).toBe('Seat 4')
    expect(await readUnsentNote('someone-else', 'row')).toBeUndefined()

    await sendNotes('someone-else')
    expect(server).toHaveBeenCalledTimes(1)
    await sendNotes('me')
    expect(server).toHaveBeenLastCalledWith('row', 'Seat 4')
    expect(await readUnsentNote('me', 'row')).toBeUndefined()
  })

  it('keeps a change made while an earlier one was on its way', async () => {
    let arrive = () => {}
    server.mockReturnValueOnce(new Promise<void>((resolve) => (arrive = resolve)))
    await saveNote(note)
    server.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await saveNote({ ...note, text: 'Seat 5' })
    arrive()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(await readUnsentNote('me', 'row')).toBe('Seat 5')
  })
})
