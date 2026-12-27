import { tierMatchTierSchema, type TierMatchAssignments, type TierMatchTier } from '@doot-games/sdk'

export function moveTierObject(assignments: TierMatchAssignments, id: string, tier: TierMatchTier | 'pool') {
  const next = { ...assignments }
  if (tier === 'pool') delete next[id]
  else Object.defineProperty(next, id, { value: tier, enumerable: true, configurable: true, writable: true })
  return next
}

export function readTierRanking(objects: { id: string }[], value: unknown) {
  const input = value as { assignments?: Record<string, unknown>; confirmed?: unknown } | null
  const assignments: TierMatchAssignments = Object.fromEntries(objects.flatMap(({ id }) => {
    if (!input?.assignments || !Object.hasOwn(input.assignments, id)) return []
    const tier = tierMatchTierSchema.safeParse(input.assignments[id])
    return tier.success ? [[id, tier.data]] : []
  }))
  const count = Object.keys(assignments).length
  return { assignments, count, confirmed: input?.confirmed === true && count === objects.length }
}

export function tierMatchScore(objects: { id: string }[], assignments: TierMatchAssignments, solution: TierMatchAssignments, maxPoints: number) {
  const hits = objects.filter(({ id }) => Object.hasOwn(solution, id) && assignments[id] === solution[id]).length
  return { hits, points: objects.length ? Math.round(maxPoints * hits / objects.length) : 0 }
}

export function shuffleTierObjects<T>(objects: T[], random = Math.random): T[] {
  const shuffled = [...objects]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const item = shuffled[i]!
    shuffled[i] = shuffled[j]!
    shuffled[j] = item
  }
  return shuffled
}
