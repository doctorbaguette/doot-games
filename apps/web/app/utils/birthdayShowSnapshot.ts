import { boardDefinitionSchema, boardMediaUrlSchema, publicBoard, z, type BoardDefinition } from '@doot-games/sdk'
import { birthdayBoardSchema, newBirthdayBoard } from './birthdayBoard'
import { characterAssignmentsSchema } from './birthdayCharacters'

export const birthdayShowSnapshotSchema = z.object({
  version: z.literal(1), sourceId: z.string(), frozenAt: z.number(),
  definition: boardDefinitionSchema.optional(),
  mediaUrls: z.record(z.string(), boardMediaUrlSchema).optional(),
  characterAssignments: characterAssignmentsSchema.optional(),
  characterBots: z.array(z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/)).max(15).optional(),
  state: birthdayBoardSchema,
}).refine(s => s.definition ? JSON.stringify(publicBoard(s.definition, s.mediaUrls)) === JSON.stringify(s.state.board) : s.state.board === undefined,
{ message: 'Die Show-Konfiguration passt nicht zum Board-Zustand.' })
export type BirthdayShowSnapshot = z.infer<typeof birthdayShowSnapshotSchema>
export function updateIdleBirthdayShow(snapshot: BirthdayShowSnapshot, definition: BoardDefinition, mediaUrls: Record<string, string>) {
  if (snapshot.state.active) return false
  const state = { ...snapshot.state, board: publicBoard(definition, mediaUrls) }
  if (!birthdayBoardSchema.safeParse(state).success) return false
  const characterIds = new Set(definition.characters?.map(character => character.id))
  snapshot.characterAssignments = Object.fromEntries(Object.entries(snapshot.characterAssignments ?? {})
    .filter(([, character]) => character === null || characterIds.has(character)))
  snapshot.definition = definition
  snapshot.mediaUrls = mediaUrls
  snapshot.state = state
  return true
}

export function freezeBirthdayShow(definition?: BoardDefinition, sourceId = 'prototype', mediaUrls: Record<string, string> = {}): BirthdayShowSnapshot {
  const copy = definition ? boardDefinitionSchema.parse(JSON.parse(JSON.stringify(definition))) : undefined
  return { version: 1, sourceId, frozenAt: Date.now(), ...(copy ? { definition: copy, mediaUrls: { ...mediaUrls } } : {}), state: newBirthdayBoard(copy, mediaUrls) }
}
export function readBirthdayShow(raw: string | null, sourceId = 'prototype'): BirthdayShowSnapshot | null {
  try {
    const data = JSON.parse(raw ?? 'null')
    const parsed = birthdayShowSnapshotSchema.safeParse(data)
    if (parsed.success && parsed.data.sourceId === sourceId) return parsed.data
    // The original three-field prototype stored just its public progress.
    const legacy = sourceId === 'prototype' ? birthdayBoardSchema.safeParse(data) : null
    if (legacy?.success && !legacy.data.board) return { ...freezeBirthdayShow(), state: legacy.data }
    return null
  } catch { return null }
}
