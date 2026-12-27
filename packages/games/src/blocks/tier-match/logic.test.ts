import { describe, expect, it } from 'vitest'
import { moveTierObject, readTierRanking, shuffleTierObjects, tierMatchScore } from './logic'

describe('TIER MATCH rankings', () => {
  it.each([5, 10, 15, 20, 30])('supports %i objects', count => {
    const objects = Array.from({ length: count }, (_, i) => ({ id: `item-${i}` }))
    let assignments = {}
    for (const tier of ['S', 'A', 'B', 'C', 'D', 'pool'] as const) {
      for (const { id } of objects) assignments = moveTierObject(assignments, id, tier)
      const ranking = readTierRanking(objects, { assignments, confirmed: true })
      expect(ranking.count).toBe(tier === 'pool' ? 0 : count)
      expect(ranking.confirmed).toBe(tier !== 'pool')
    }
    const shuffled = shuffleTierObjects(objects, () => 0)
    expect(shuffled).not.toEqual(objects)
    expect(new Set(shuffled)).toEqual(new Set(objects))
  })

  it('counts exact tier matches and rounds against the actual number of objects', () => {
    const objects = Array.from({ length: 20 }, (_, i) => ({ id: String(i) }))
    const solution = Object.fromEntries(objects.map(({ id }) => [id, 'A' as const]))
    for (const [hits, points] of [[20, 500], [15, 375], [10, 250]] as const) {
      const assignments = Object.fromEntries(objects.slice(0, hits).reverse().map(({ id }) => [id, 'A' as const]))
      expect(tierMatchScore(objects, assignments, solution, 500)).toEqual({ hits, points })
    }
    expect(tierMatchScore(objects.slice(0, 3), { 0: 'A', 1: 'D' }, solution, 500)).toEqual({ hits: 1, points: 167 })
    expect(readTierRanking(objects, { assignments: { 0: 'S', 1: 'X', extra: 'A' }, confirmed: true })).toEqual({
      assignments: { 0: 'S' }, count: 1, confirmed: false,
    })
  })
})
