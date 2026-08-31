import { describe, expect, it } from 'vitest'
import * as prismaEnums from '@/generated/prisma/enums'
import {
  equipmentSchema,
  experienceSchema,
  guideDepthSchema,
  movementPatternSchema,
  muscleSchema,
  slotRoleSchema,
  unitSchema,
} from '@/lib/validation/domain'

/**
 * The engine works in the vocabulary declared in lib/validation/domain.ts and the database
 * works in Prisma's enums. The mapping between them is the identity function, which is
 * only true for as long as both lists say the same thing. Adding a member to one and
 * forgetting the other would otherwise surface as a runtime cast failure somewhere far
 * away from the change.
 */
const PAIRS = [
  ['Unit', unitSchema, prismaEnums.Unit],
  ['Equipment', equipmentSchema, prismaEnums.Equipment],
  ['Muscle', muscleSchema, prismaEnums.Muscle],
  ['MovementPattern', movementPatternSchema, prismaEnums.MovementPattern],
  ['SlotRole', slotRoleSchema, prismaEnums.SlotRole],
  ['Experience', experienceSchema, prismaEnums.Experience],
  ['GuideDepth', guideDepthSchema, prismaEnums.GuideDepth],
] as const

describe('prisma enums match the domain vocabulary', () => {
  it.each(PAIRS)('%s', (_name, schema, prismaEnum) => {
    expect([...schema.options].sort()).toEqual(Object.values(prismaEnum).sort())
  })
})
