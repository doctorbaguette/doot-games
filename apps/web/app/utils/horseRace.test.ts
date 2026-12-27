import { describe, expect, it } from 'vitest'
import { createDefaultBoard, defaultBoardBrains } from '@doot-games/sdk'
import { acceptRaceBet, horseRaceChannel, openRace, raceResults, settledRaceBets, type Suit } from '../../../../packages/games/src/blocks/horse-race/race'
import { birthdayLeaderboard, finishBirthdayCell, newBirthdayBoard, startBirthdayCell } from './birthdayBoard'
import { birthdayGameForField } from './birthdayBoardGames'
import { botHorseBet } from './birthdayBots'
import { cellStatus } from './boardEditorStatus'

const players = [{ id: 'mika', name: 'Mika' }, { id: 'lea', name: 'Lea' }]
const points = (pick: Suit, stake: number) => ({ kind: 'points', wager: { pick, stake } })

describe('Pferderennen on the Birthday board', () => {
  it('uses the bank balance in each race and commits only settled net deltas once', () => {
    const board = createDefaultBoard()
    board.slots[0] = { id: 'quiz', label: 'Quiz', value: 100, target: { kind: 'builtin', game: 'brains', brains: defaultBoardBrains() } }
    const field = { id: 'horse', label: 'Pferderennen', value: 999, target: { kind: 'builtin', game: 'horse-race', 'horse-race': { partyEnabled: true } } } as const
    board.slots[1] = field
    expect(cellStatus(field)).toBe('Fertig')
    expect(birthdayGameForField('horse', board).config.rounds[0]?.content).toEqual({ partyEnabled: true })
    const quiz = startBirthdayCell(newBirthdayBoard(board), 'quiz', 'quiz-run')
    const afterQuiz = finishBirthdayCell(quiz, 'quiz-run', { headline: 'Quiz', leaderboard: players.map(p => ({ ...p, score: 1 })) },
      { game: 'brains', maxPoints: 100 })
    const active = startBirthdayCell(afterQuiz, 'horse', 'horse-run')
    const base = Object.fromEntries(birthdayLeaderboard(active).map(p => [p.id, p.points]))
    const races = []
    for (let number = 1; number <= 3; number++) {
      const window = String(number)
      const open = openRace(races, window, players, base)!
      const mika = horseRaceChannel(0, window, 'mika', 'points')
      expect(acceptRaceBet(open, 0, mika, points('pik', 1000), true)).toBe(open)
      expect(acceptRaceBet(open, 0, horseRaceChannel(0, 'old', 'mika', 'points'), points('pik', 1), true)).toBe(open)
      const wager = number === 1 ? 100 : number === 2 ? 200 : 0
      const first = acceptRaceBet(open, 0, mika, points('pik', wager), true)
      expect(acceptRaceBet(first, 0, mika, points('pik', wager), true)).toBe(first)
      const bot = botHorseBet({ partyEnabled: true, races: [first] }, 0, 'lea', () => .9)!
      const both = acceptRaceBet(first, 0, bot.channel, { kind: 'points', wager: bot.wager }, true)
      const closed = { ...both, phase: 'closed' } as const
      expect(acceptRaceBet(closed, 0, mika, points('kreuz', wager), true)).toBe(closed)
      const reveal = { ...closed, phase: 'reveal', winner: number === 2 ? 'kreuz' : 'pik' } as const
      expect(settledRaceBets([reveal])).toEqual([])
      races.push({ ...reveal, phase: 'settled' } as const)
      expect(raceResults(races.at(-1)!)[0]?.total).toBe(number === 1 ? 200 : 0)
    }
    const outcome = { game: 'horse-race', bets: settledRaceBets(races), maxPoints: field.value } as const
    const results = { headline: 'Rennen' }
    const completed = finishBirthdayCell(active, 'horse-run', results, outcome)
    expect(birthdayLeaderboard(completed).find(p => p.id === 'mika')?.points).toBe(0)
    expect(() => finishBirthdayCell(completed, 'horse-run', results, outcome)).toThrow()
  })

  it('rejects party wagers when disabled and supports a zero-stake party-only participant', () => {
    const race = openRace([], 'first', players, {})!
    const channel = horseRaceChannel(0, race.window, 'mika', 'party')
    const party = { kind: 'party', wager: { pick: 'pik', stake: 0 } }
    expect(acceptRaceBet(race, 0, channel, party, false)).toBe(race)
    const joined = acceptRaceBet(race, 0, channel, party, true)
    expect(joined.bets).toHaveLength(0)
    expect(joined.partyBets).toHaveLength(1)
    const locked = { ...joined, phase: 'closed' } as const
    const exited = acceptRaceBet(locked, 0, channel, { kind: 'party', wager: null }, true)
    expect(exited.partyBets).toHaveLength(0)
    expect(acceptRaceBet(exited, 0, channel, party, true)).toBe(exited)
  })
})
