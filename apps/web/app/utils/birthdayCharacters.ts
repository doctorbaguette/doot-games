import { z, MAX_BIRTHDAY_CHARACTERS } from '@doot-games/sdk'

export const BIRTHDAY_CHARACTERS_CHANNEL = 'birthday-board/characters'
export const BIRTHDAY_CLAIM_CHANNEL = 'birthday-board/character-claim'
export const BIRTHDAY_CLAIM_REPLY = 'birthday-board/character-reply'
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/)
const character = z.object({
  id, name: z.string().min(1).max(80),
  image: z.string().regex(/^\/api\/media\/img_[a-f0-9]{32}\/image\?key=[a-f0-9]{64}$/).nullable(),
})
export const characterAssignmentsSchema = z.record(id, id.nullable()).refine(assignments => {
  const issued = Object.values(assignments).filter(value => value !== null)
  return new Set(issued).size === issued.length
})
export const birthdayCharactersSchema = z.object({
  sessionId: id,
  locked: z.boolean(),
  choices: z.array(character).max(MAX_BIRTHDAY_CHARACTERS),
  assignments: characterAssignmentsSchema,
})
export const characterClaimSchema = z.object({ sessionId: id, requestId: id, characterId: id.nullable() }).strict()
export const characterReplySchema = z.object({
  sessionId: id, requestId: id, status: z.enum(['ok', 'taken', 'locked', 'unknown']),
})
export type BirthdayCharacters = z.infer<typeof birthdayCharactersSchema>
export type CharacterAssignments = z.infer<typeof characterAssignmentsSchema>
export type CharacterClaimStatus = z.infer<typeof characterReplySchema>['status']

/** One synchronous decision by the existing room host, including switches. */
export function assignCharacter(
  state: BirthdayCharacters,
  playerId: string,
  characterId: string | null,
  hostOverride = false,
): { status: CharacterClaimStatus; assignments: CharacterAssignments } {
  const { assignments } = state
  if (state.locked && !hostOverride && Object.hasOwn(assignments, playerId)) return { status: 'locked', assignments }
  if (characterId !== null) {
    if (!state.choices.some(item => item.id === characterId)) return { status: 'unknown', assignments }
    if (Object.entries(assignments).some(([player, selected]) => player !== playerId && selected === characterId)) {
      return { status: 'taken', assignments }
    }
  }
  return { status: 'ok', assignments: { ...assignments, [playerId]: characterId } }
}

export function firstAvailableCharacter(state: BirthdayCharacters, reserve = 0) {
  const assigned = new Set(Object.values(state.assignments))
  const available = state.choices.filter(choice => !assigned.has(choice.id))
  return available.length > reserve ? available[0]!.id : null
}
