import { describe, expect, it } from 'vitest'
import { botBet, botDelay, botInput, botRandom } from './birthdayBots'

describe('Birthday bot adapters', () => {
  it('uses deterministic per-bot randomness and clamps delay to the deadline', () => {
    const a = botRandom('TEST:Bot 01')
    const b = botRandom('TEST:Bot 01')
    expect(Array.from({ length: 10 }, a)).toEqual(Array.from({ length: 10 }, b))
    expect(botDelay('realistic', () => .5, 2100)).toBe(1200)
    expect(botDelay('instant', () => .5)).toBe(0)
  })

  it('creates a complete tier ranking for the configured objects', () => {
    const content = { objects: Array.from({ length: 13 }, (_, index) => ({ id: 'item-' + index })) }
    const input = botInput({ instance: { block: 'tier-match', content }, content, player: 'bot', random: () => .5 })
    expect(input).toEqual({ assignments: Object.fromEntries(content.objects.map(({ id }) => [id, 'B'])), confirmed: true })
  })

  it('chooses real quiz options and rejects self votes in DRAW', () => {
    const options = [{ id: 'mine' }, { id: 'theirs' }]
    const content = { options }
    const ctx = { content, player: 'bot', authors: { mine: 'bot', theirs: 'other' }, random: () => 0 }
    expect(botInput({ ...ctx, instance: { block: 'drawvote', content } })).toEqual({ choice: 'theirs' })
    expect(botInput({ ...ctx, instance: { block: 'guess', content } })).toEqual({ choice: 0 })
    expect(botInput({ ...ctx, instance: { block: 'guess', content }, random: () => .9 })).toEqual({ choice: 1 })
    expect(botInput({ ...ctx, instance: { block: 'draw', content } })).toMatchObject({ strokes: [{ points: expect.any(Array) }] })
  })

  it('only bets outside the active duel and with enough points', () => {
    const tournament = { version: 1, players: ['a','b'].map(id => ({ id, name: id })), seeds: ['a','b'],
      matches: [{ id: 'r0-m0', status: 'pending', winnerId: null, betting: { id: 'window', eligible: [{ id: 'bot', name: 'Bot' }], picks: [] } }] }
    const decide = (id: string, balance: number) => botBet({ tournament }, 0, id, { [id]: balance }, () => .9)
    expect(decide('a', 100)).toBeUndefined()
    expect(decide('bot', 9)).toBeUndefined()
    expect(decide('bot', 10)).toEqual({ channel: 'external-challenge/bets/0/window/bot', pickId: 'b' })
  })
})
