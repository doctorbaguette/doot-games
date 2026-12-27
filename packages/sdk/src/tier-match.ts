import { z } from 'zod'

export const tierMatchTiers = ['S', 'A', 'B', 'C', 'D'] as const
export const tierMatchTierSchema = z.enum(tierMatchTiers)
export const tierMatchIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/).refine(id => id !== '__proto__')
export const tierMatchObjectSchema = z.object({ id: tierMatchIdSchema, name: z.string().trim().min(1).max(120) })
export const tierMatchAssignmentsSchema = z.record(tierMatchIdSchema, tierMatchTierSchema)
export type TierMatchAssignments = z.infer<typeof tierMatchAssignmentsSchema>
export type TierMatchTier = z.infer<typeof tierMatchTierSchema>
export const tierMatchSettingsSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().max(2000),
  prompt: z.string().trim().min(1).max(2000),
  timer: z.number().int().min(5).max(600),
})
