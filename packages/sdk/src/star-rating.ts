import { z } from 'zod'

// Store stars as whole half-star steps: 1 = 0.5 stars, 10 = 5 stars.
export const ratingSteps = z.number().int().min(1).max(10)
export const ratingViewingSchema = z.object({
  date: z.string().regex(/^\d{2}\.\d{2}\.\d{4}$/),
  rating: ratingSteps.nullable(),
  rewatch: z.boolean(),
}).strict()
export const ratingModerationSchema = z.object({
  viewings: z.array(ratingViewingSchema).max(100),
  personal: z.string().max(4000),
  trivia: z.string().max(4000),
  notes: z.string().max(4000),
}).strict()
export const ratingFilmFields = z.object({
  title: z.string().trim().min(1).max(200),
  year: z.number().int().min(1800).max(2200).nullable(),
  rating: ratingSteps.nullable(),
  moderation: ratingModerationSchema,
})
export const defaultRatingModeration = () => ({ viewings: [], personal: '', trivia: '', notes: '' })
export const defaultRatingQuestion = 'Wie habe ich diesen Film bewertet?'
export const starRatingTimer = z.number().int().min(5).max(600)
