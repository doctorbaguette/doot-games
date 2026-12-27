import { ratingSteps, starRatingTimer, z, type GameComposition } from '@doot-games/sdk'
import { ownPrivateInput, protectPrivateInputs, sealPrivateInput, type Address } from '../../runtime/privateInputs'

export const starRatingPublicSchema = z.object({
  movie: z.string(),
  year: z.number().int().nullable(),
  question: z.string(),
  poster: z.string(),
  timer: starRatingTimer,
  hostKey: z.string().optional(),
})
export type StarRatingPublic = z.infer<typeof starRatingPublicSchema>
export const ratingInputSchema = z.object({ steps: ratingSteps }).strict()
export type RatingInput = z.infer<typeof ratingInputSchema>
function readRating(value: unknown) {
  const parsed = ratingInputSchema.safeParse(value)
  return parsed.success ? parsed.data : undefined
}
export function sealRating(content: StarRatingPublic, address: Address, input: RatingInput) {
  const checked = readRating(input)
  if (checked) return sealPrivateInput('star-rating', content.hostKey, address, checked)
}
export function ownRating(content: StarRatingPublic, address: Address, value: unknown) {
  return ownPrivateInput('star-rating', content.hostKey, address, value, readRating)
}
export function protectStarRatingInputs(config: GameComposition, scope: string, owner = scope, fresh = false) {
  return protectPrivateInputs(config, scope, owner, fresh, 'star-rating', value => starRatingPublicSchema.parse(value), (_, value) => readRating(value))
}

export const ratingText = (steps: number) => (steps / 2).toLocaleString('de-DE', { minimumFractionDigits: 1 })
export function ratingUnits(correct: number, guess?: number) {
  if (!ratingSteps.safeParse(guess).success) return 0
  return Math.max(0, 2 - Math.abs(correct - guess!))
}
export function ratingToBoardPoints(score: number, films: number, max: number) {
  if (!films) return 0
  return Math.min(max, Math.max(0, Math.round((Math.round(score * 2) * max) / (films * 2))))
}
export interface RatingReveal {
  correct: number
  rows: { id: string; name: string; steps: number | null; units: number }[]
}
export function ratingStandings(reveals: (RatingReveal | undefined)[]) {
  const totals = new Map<string, { id: string; name: string; score: number }>()
  for (const reveal of reveals) for (const row of reveal?.rows ?? []) {
    totals.set(row.id, { id: row.id, name: row.name, score: (totals.get(row.id)?.score ?? 0) + row.units / 2 })
  }
  return [...totals.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
}
