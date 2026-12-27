import { describe, expect, it } from 'vitest'
import { claspEncodedSize, OFFLOAD_THRESHOLD_BYTES, type RelayValue } from '@doot-games/engine'
import { boardMapAttackSchema, defaultBoardMapAttack, MAP_ATTACK_MAX_LOCATIONS } from '@doot-games/sdk'
import {
  EARTH_RADIUS, mapAttackBotInput, mapAttackRadiusPath, mapDistance, matchMapAttackPins, rankMapAttack, readMapAttackInput,
  scoreMapAttack, type MapAttackPublic,
} from './logic'

const east = (meters: number) => ({ lat: 0, lng: meters * 180 / (Math.PI * EARTH_RADIUS) })
const content: MapAttackPublic = { ...defaultBoardMapAttack(), pinCount: 1, image: '', maxPoints: 500 }

describe('MAP ATTACK distance and matching', () => {
  it('uses the PINPOINT attenuation and rounds only after computing the score', () => {
    const points = (d: number) => scoreMapAttack(content, [east(0)], [east(d)]).points
    expect([0, 10, 25, 100, 250, 500, 900].map(points)).toEqual([500, 500, 500, 421, 263, 0, 0])
    expect(scoreMapAttack(content, [east(0)], []).missingPins).toBe(1)
    expect(scoreMapAttack({ ...content, fullDistance: 100_000, zeroDistance: 300_000 }, [east(0)], [east(200_000)]).points).toBe(250)
    expect(mapDistance({ lng: 179.99, lat: 0 }, { lng: -179.99, lat: 0 })).toBeCloseTo(2223.90, 2)
    expect(mapAttackRadiusPath({ lng: 11, lat: 49 }, 200).every(p => Math.abs(mapDistance({ lng: 11, lat: 49 }, p) - 200) < 1e-6)).toBe(true)
  })

  it('uses inclusive binary hits and rounds once for all sites', () => {
    const locations = Array.from({ length: 8 }, (_, i) => east(i * 5000))
    const score = (pins: ReturnType<typeof east>[]) => scoreMapAttack({ ...content, mode: 'find-all', pinCount: 8 }, locations, pins)
    const all = [east(0), east(5200), east(10_201), east(15_199), east(20_000), east(24_800), east(5_020)]
    expect(score(all)).toMatchObject({ hits: 5, points: 313, unscoredPins: 2, missingPins: 1 })
    expect(score([east(200)])).toMatchObject({ hits: 1, points: 63 })
    expect(score([east(200.01)])).toMatchObject({ hits: 0, points: 0, unscoredPins: 1 })
    expect(score(locations)).toMatchObject({ hits: 8, points: 500 })
    expect(score([])).toMatchObject({ hits: 0, points: 0, missingPins: 8 })
  })

  it('prioritizes cardinality, minimizes distance over all matchings and ignores pin order', () => {
    const solution = [east(0), east(270)]
    const pins = [east(100), east(-130)]
    const assignments = matchMapAttackPins(pins, solution, 200)
    expect(assignments.map(match => [match.pin, match.location])).toEqual([[1, 0], [0, 1]])
    expect(matchMapAttackPins([...pins].reverse(), solution, 200).map(match => [match.pin, match.location])).toEqual([[0, 0], [1, 1]])
    const close = matchMapAttackPins([east(80), east(95)], [east(0), east(100)], 200)
    expect(close.map(match => [match.pin, match.location])).toEqual([[0, 0], [1, 1]])
    expect(close.reduce((sum, match) => sum + match.distance, 0)).toBeCloseTo(85)
    expect(matchMapAttackPins([east(100), east(-100)], [east(0)], 200)).toEqual([{ pin: 1, location: 0, distance: mapDistance(east(-100), east(0)) }])
  })

  it('assigns ranks by distance within equal points or hits and preserves true ties', () => {
    const players = ['Bert', 'Ada', 'Caro', 'Dina'].map(id => ({ id, name: id }))
    const submit = (list: number[]) => ({ pins: list.map(east), confirmed: false })
    const inputs = new Map([['Bert', submit([1])], ['Ada', submit([5])], ['Dina', submit([5])]])
    expect(rankMapAttack(content, [east(0)], players, inputs).rankings.map(row => [row.id, row.rank])).toEqual([
      ['Bert', 1], ['Ada', 2], ['Dina', 2], ['Caro', 4],
    ])
    inputs.set('Dina', submit([350]))
    expect(rankMapAttack({ ...content, mode: 'find-all', pinCount: 2 }, [east(0), east(3000)], players, inputs).rankings.map(row => [row.id, row.rank])).toEqual([
      ['Bert', 1], ['Ada', 2], ['Caro', 3], ['Dina', 3],
    ])
  })

  it('fits a complete max-size reveal for fifteen bots and a phone into one relay frame', () => {
    const locations = Array.from({ length: MAP_ATTACK_MAX_LOCATIONS }, (_, i) => ({ ...east(i * 5000), name: 'Ä'.repeat(120) }))
    const pins = locations.map(({ lng, lat }) => ({ lng, lat }))
    const players = Array.from({ length: 16 }, (_, i) => ({ id: `player-${i}`, name: `Testperson ${i}` }))
    const inputs = new Map(players.map(({ id }) => [id, { confirmed: true, pins }]))
    const reveal = rankMapAttack({ ...content, mode: 'find-all', pinCount: locations.length }, locations, players, inputs)
    expect(reveal.rankings.every(row => row.hits === MAP_ATTACK_MAX_LOCATIONS)).toBe(true)
    expect(claspEncodedSize(reveal as unknown as RelayValue)).toBeLessThan(OFFLOAD_THRESHOLD_BYTES)
  })
})

describe('MAP ATTACK validation', () => {
  it('validates modes, distinct in-bounds locations, start position and configurable thresholds', () => {
    const draft = defaultBoardMapAttack()
    const one = { ...draft, solution: [east(0)] }
    expect(boardMapAttackSchema.safeParse(draft).success).toBe(false)
    expect(boardMapAttackSchema.safeParse(one).success).toBe(true)
    expect(boardMapAttackSchema.safeParse({ ...one, zeroDistance: 25 }).success).toBe(false)
    expect(boardMapAttackSchema.safeParse({ ...one, mode: 'find-all' }).success).toBe(false)
    const many = { ...one, mode: 'find-all', solution: Array.from({ length: MAP_ATTACK_MAX_LOCATIONS }, (_, i) => east(i)) }
    expect(boardMapAttackSchema.safeParse(many).success).toBe(true)
    expect(boardMapAttackSchema.safeParse({ ...many, solution: [...many.solution, east(1000)] }).success).toBe(false)
    expect(boardMapAttackSchema.safeParse({ ...many, solution: [east(0), east(0)] }).success).toBe(false)
    const bounds = { west: -1, east: 1, north: 1, south: -1 }
    expect(boardMapAttackSchema.safeParse({ ...one, bounds }).success).toBe(false)
    expect(boardMapAttackSchema.safeParse({ ...one, bounds, start: { ...east(0), zoom: 4 } }).success).toBe(true)
    expect(boardMapAttackSchema.safeParse({ ...one, solution: [{ lat: 91, lng: 0 }] }).success).toBe(false)
  })

  it('rejects invalid answers outright and builds confirmed bots from public data', () => {
    const publicContent = { ...content, pinCount: 8, mode: 'find-all', bounds: { west: 10, east: 12, south: 48, north: 50 } }
    const pin = { lng: 10.1, lat: 49.2 }
    expect(readMapAttackInput(publicContent, { pins: [pin], confirmed: false })).toBeDefined()
    for (const bad of [[pin, pin], [east(0)], [{ lng: '10.5', lat: 49 }], [Array(2)], [{ lng: 11, lat: Infinity }]]) {
      expect(readMapAttackInput(publicContent, { pins: bad, confirmed: false })).toBeUndefined()
    }
    expect(readMapAttackInput(publicContent, { pins: [pin], confirmed: true })).toBeUndefined()
    expect(readMapAttackInput(publicContent, { pins: [pin], confirmed: false, points: 500 })).toBeUndefined()
    let tick = 0
    const bot = mapAttackBotInput(publicContent, () => ++tick / 20)
    expect(bot?.pins).toHaveLength(8)
    expect(bot?.confirmed).toBe(true)
    expect(readMapAttackInput(publicContent, bot)).toEqual(bot)
    expect(mapAttackBotInput({ ...publicContent, bounds: undefined }, () => ++tick % 20 / 20)?.pins).toHaveLength(8)
  })
})
