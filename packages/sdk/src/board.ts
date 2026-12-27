import { z } from 'zod'
import { ratingFilmFields, starRatingTimer } from './star-rating'
import { photoRoyaleConfigSchema } from './photo-royale'
import { tierMatchObjectSchema, tierMatchSettingsSchema, tierMatchTierSchema } from './tier-match'
import { defaultMapAttackSettings, mapAttackSettingsSchema, mapAttackSolutionSchema, validateMapAttackSolution } from './map-attack'

export const boardGameTypeSchema = z.enum(['brains', 'draw', 'versus', 'tier-match', 'photo-royale', 'map-attack', 'horse-race', 'star-rating'])
export type BoardGameType = z.infer<typeof boardGameTypeSchema>
const idSchema = z.string().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/)
// A discriminated target leaves room for future saved-game/question/media targets.
// Phase 1 deliberately rejects those rather than pretending they can be played.
export const boardImageIdSchema = z.string().regex(/^img_[a-f0-9]{32}$/)
export const boardStarRatingSchema = z.object({
  title: z.string().trim().min(1).max(120),
  question: z.string().trim().min(1).max(500),
  timer: starRatingTimer,
  films: z.array(ratingFilmFields.extend({ imageId: boardImageIdSchema.optional() }).strict()).min(1).max(50),
}).strict()
export type BoardStarRating = z.infer<typeof boardStarRatingSchema>
export const starRatingReady = (config?: BoardStarRating) => !!config?.films.length && config.films.every(film => film.rating !== null)

export const MAX_BIRTHDAY_CHARACTERS = 100
export const birthdayCharacterSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1, 'Bitte jeden Charakter benennen.').max(80),
  imageId: boardImageIdSchema,
}).strict()
export type BirthdayCharacter = z.infer<typeof birthdayCharacterSchema>
export const boardBrainsSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  options: z.array(z.object({ label: z.string().trim().min(1).max(500) }).strict()).length(4),
  correct: z.number().int().min(0).max(3),
  timer: z.number().int().min(5).max(600).nullable().optional(),
  imageId: boardImageIdSchema.optional(),
  explanation: z.string().max(4000).optional(),
}).strict()
export const boardDrawSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  timer: z.number().int().min(5).max(600).nullable(),
  voteTimer: z.number().int().min(5).max(600).optional(),
  imageId: boardImageIdSchema.optional(),
}).strict()
export function defaultBoardBrains(): z.infer<typeof boardBrainsSchema> {
  return { prompt: 'Wie viele Flächen hat ein gewöhnlicher Spielwürfel?', options: [4, 6, 8, 12].map(n => ({ label: String(n) })), correct: 1, explanation: '' }
}
export function defaultBoardDraw(): z.infer<typeof boardDrawSchema> {
  return { prompt: 'Zeichne einen Dinosaurier auf einer Geburtstagsparty!', timer: 90 }
}
export const boardTierMatchSchema = tierMatchSettingsSchema.extend({
  objects: z.array(tierMatchObjectSchema.extend({
    imageId: boardImageIdSchema.optional(),
    tier: tierMatchTierSchema.optional(),
  }).strict()).min(1, 'Bitte mindestens ein Objekt für TIER MATCH hinzufügen.')
    .refine(objects => new Set(objects.map(object => object.id)).size === objects.length, 'Objekt-IDs müssen eindeutig sein.')
    .refine(objects => objects.every(object => object.imageId && object.tier), 'Bitte jedem TIER MATCH-Objekt ein Bild und ein richtiges Tier zuweisen.'),
  revealImageId: boardImageIdSchema.optional(),
}).strict().refine(config => !config.revealImageId || config.objects.every(object => object.imageId !== config.revealImageId),
  'Das Auflösungsbild muss getrennt von den Objektbildern gespeichert werden.')
export type BoardTierMatch = z.infer<typeof boardTierMatchSchema>

const boardMapAttackFields = mapAttackSettingsSchema.extend({
  solution: mapAttackSolutionSchema,
  imageId: boardImageIdSchema.optional(),
}).strict()
export const boardMapAttackSchema = boardMapAttackFields.superRefine(validateMapAttackSolution)
export type BoardMapAttack = z.infer<typeof boardMapAttackSchema>
export function defaultBoardMapAttack(): BoardMapAttack {
  return { ...defaultMapAttackSettings(), solution: [] }
}

// Optional payloads preserve old boards and edits when switching the selected game.
export const boardTargetSchema = z.object({
  kind: z.literal('builtin'), game: boardGameTypeSchema,
  'tier-match': boardTierMatchSchema.optional(),
  'photo-royale': photoRoyaleConfigSchema.strict().optional(),
  'map-attack': boardMapAttackFields.optional(),
  'star-rating': boardStarRatingSchema.optional(),
  'horse-race': z.object({ partyEnabled: z.boolean() }).strict().optional(),
  brains: boardBrainsSchema.optional(), draw: boardDrawSchema.optional(),
  versus: z.object({ title: z.string().trim().min(1).max(120), description: z.string().max(2000) }).strict().optional(),
}).strict().refine(target => target.game !== 'tier-match' || !!target['tier-match'], 'Bitte TIER MATCH vollständig konfigurieren.')
  .refine(target => target.game !== 'photo-royale' || !!target['photo-royale'], 'Bitte PHOTO ROYALE vollständig konfigurieren.')
  .superRefine((target, ctx) => {
    if (target.game !== 'map-attack') return
    if (!target['map-attack']) {
      ctx.addIssue({ code: 'custom', path: ['map-attack'], message: 'Bitte MAP ATTACK vollständig konfigurieren.' })
      return
    }
    const parsed = boardMapAttackSchema.safeParse(target['map-attack'])
    if (!parsed.success) for (const issue of parsed.error.issues) {
      ctx.addIssue({ ...issue, path: ['map-attack', ...issue.path] })
    }
  })
export const boardCellSchema = z.object({
  id: idSchema,
  label: z.string().trim().min(1, 'Bitte jedes Feld beschriften.').max(120),
  value: z.number().int().min(0).max(1000000),
  description: z.string().max(2000).optional(),
  previewImageId: boardImageIdSchema.optional(),
  target: boardTargetSchema,
}).strict()
export type BoardCell = z.infer<typeof boardCellSchema>
export const BIRTHDAY_GRID_SIZE = 16
export const boardMediaUrlSchema = z.string().regex(/^(?:\/api\/media\/img_[a-f0-9]{32}\/image\?key=[a-f0-9]{64}|\/favicon\.svg)$/)
const boardHeader = {
  title: z.string().trim().min(1, 'Bitte einen Namen für die Gameshow eingeben.').max(120),
  characters: z.array(birthdayCharacterSchema).max(MAX_BIRTHDAY_CHARACTERS)
    .refine(items => new Set(items.map(item => item.id)).size === items.length, 'Charaktere benötigen eindeutige IDs.').optional(),
}
const legacyBoardSchema = z.object({
  ...boardHeader,
  version: z.literal(1),
  categories: z.array(z.object({
    id: idSchema,
    name: z.string().trim().min(1, 'Bitte jede Kategorie benennen.').max(80),
    cells: z.array(boardCellSchema).min(1).max(10),
  }).strict()).min(1).max(12),
}).strict().refine(board => new Set(board.categories.map(c => c.id)).size === board.categories.length
  && new Set(board.categories.flatMap(c => c.cells.map(f => f.id))).size === board.categories.flatMap(c => c.cells).length,
{ message: 'Kategorien und Felder benötigen eindeutige IDs.' })
const gridBoardSchema = z.object({
  ...boardHeader,
  version: z.literal(2),
  slots: z.array(boardCellSchema.nullable()).length(BIRTHDAY_GRID_SIZE),
}).strict().refine(board => uniqueFieldIds(board.slots), { message: 'Spiele benötigen eindeutige IDs.' })
export const boardDefinitionSchema = z.union([legacyBoardSchema, gridBoardSchema])
export type BoardDefinition = z.infer<typeof boardDefinitionSchema>
export type LegacyBoardDefinition = z.infer<typeof legacyBoardSchema>
export type GridBoardDefinition = z.infer<typeof gridBoardSchema>

const legacyPublicBoardSchema = z.object({
  version: z.literal(1), title: z.string().max(120),
  categories: z.array(z.object({ id: idSchema, name: z.string().max(80), cells: z.array(z.object({ id: idSchema, label: z.string().max(120), value: z.number().int().nonnegative(), description: z.string().max(2000).optional() }).strict()).min(1).max(10) }).strict()).min(1).max(12),
}).strict()
const gridPublicBoardSchema = z.object({
  version: z.literal(2), title: z.string().max(120),
  slots: z.array(z.object({
    id: idSchema, label: z.string().max(120), description: z.string().max(2000).optional(),
    preview: boardMediaUrlSchema.optional(),
  }).strict().nullable()).length(BIRTHDAY_GRID_SIZE),
}).strict().refine(board => uniqueFieldIds(board.slots))
export const publicBoardSchema = z.union([legacyPublicBoardSchema, gridPublicBoardSchema])
export type PublicBoard = z.infer<typeof publicBoardSchema>

function uniqueFieldIds(slots: Array<{ id: string } | null>) {
  const ids = slots.flatMap(cell => cell ? [cell.id] : [])
  return new Set(ids).size === ids.length
}
export function boardCells<T, U>(board: { version: 1; categories: Array<{ cells: T[] }> } | { version: 2; slots: Array<U | null> }): Array<T | U> {
  return board.version === 1 ? board.categories.flatMap(c => c.cells) : board.slots.filter((cell): cell is U => cell !== null)
}
/** Allowlist projection: adding private target fields later cannot leak them. */
export function publicBoard(board: BoardDefinition, mediaUrls: Record<string, string> = {}): PublicBoard {
  if (board.version === 2) {
    return { version: 2, title: board.title, slots: board.slots.map(cell => cell && ({
      id: cell.id, label: cell.label, ...(cell.description !== undefined ? { description: cell.description } : {}),
      ...(cell.previewImageId && mediaUrls[cell.previewImageId] ? { preview: mediaUrls[cell.previewImageId] } : {}),
    })) }
  }
  return { version: 1, title: board.title, categories: board.categories.map(c => ({ id: c.id, name: c.name, cells: c.cells.map(f => ({ id: f.id, label: f.label, value: f.value, ...(f.description !== undefined ? { description: f.description } : {}) })) })) }
}
export function boardMediaIds(board: BoardDefinition): string[] {
  const fieldImages = boardCells(board).flatMap(f => [
    f.previewImageId,
    ...(f.target['star-rating']?.films.map(film => film.imageId) ?? []),
    f.target.brains?.imageId, f.target.draw?.imageId, f.target['map-attack']?.imageId,
    f.target['tier-match']?.revealImageId, ...(f.target['tier-match']?.objects.map(object => object.imageId) ?? []),
  ]).filter((id): id is string => !!id)
  return [...new Set([...fieldImages, ...(board.characters ?? []).map(character => character.imageId)])]
}
export function createDefaultBoard(): GridBoardDefinition {
  return { version: 2, title: 'Birthday Gameshow 2027', slots: Array.from({ length: BIRTHDAY_GRID_SIZE }, () => null) }
}

export function copyBirthdayBoard(source: LegacyBoardDefinition, selectedIds: readonly string[]): GridBoardDefinition {
  const from = new Map(source.categories.flatMap(category => category.cells.map(cell => [cell.id, cell] as const)))
  if (selectedIds.length > BIRTHDAY_GRID_SIZE || new Set(selectedIds).size !== selectedIds.length || selectedIds.some(id => !from.has(id))) {
    throw new Error('Bitte bis zu 16 unterschiedliche Spiele aus dem bisherigen Board auswählen.')
  }
  const { slots } = createDefaultBoard()
  selectedIds.forEach((id, index) => { slots[index] = from.get(id)! })
  return gridBoardSchema.parse({ version: 2, title: `${source.title.slice(0, 114)} (4×4)`, slots, characters: source.characters })
}
