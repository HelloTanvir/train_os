import type { SlotInput } from './use-session-log'

const PREFIX = 'drop:'

/** Where the drops of a slot are kept on the phone. They are saved on the slot itself. */
export function dropSlotId(slotId: string): string {
  return `${PREFIX}${slotId}`
}

export function isDropSlot(slotId: string): boolean {
  return slotId.startsWith(PREFIX)
}

/**
 * A slot's drops, as a slot of their own.
 *
 * Kept apart from its sets because everything that counts sets must not count them: what is left to
 * do, which lift comes next, last time's numbers, records. As a slot they still get what every other
 * set has, which is surviving a reload, an undo and a second device.
 */
export function dropSlotOf(
  slot: SlotInput & { hasDropSet: boolean; loggedDrops: SlotInput['logged'] },
): SlotInput {
  return {
    ...slot,
    slotId: dropSlotId(slot.slotId),
    targetSets: slot.hasDropSet ? 1 : 0,
    // Saved with numbers that follow the slot's sets. Here they are its first and second.
    logged: slot.loggedDrops.map((set, index) => ({ ...set, setNumber: index + 1 })),
    previous: [],
    personalBest: null,
    suggestedWeight: undefined,
    suggestedReps: undefined,
    alternatives: [],
  }
}
