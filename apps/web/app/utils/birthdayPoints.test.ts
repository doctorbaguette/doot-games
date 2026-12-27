import { legacyBirthdayBoard } from './legacyBirthdayBoard.fixture'
import { describe, expect, it } from 'vitest'
import { birthdayDrawingWinners, birthdayLeaderboard, finishBirthdayCell, newBirthdayBoard, readBirthdayBoard, startBirthdayCell } from './birthdayBoard'
import { birthdayTournamentOutcome, canAffordGlobalBet, globalBetBalance, globalBetContributions } from '../../../../packages/games/src/blocks/external-challenge/globalBetting'
import { bracket, confirmMatch, correctWinner, createTournament, currentMatch, openBetting, recordBet, startMatch, tournamentSchema } from '../../../../packages/games/src/blocks/external-challenge/tournament'

const results = { leaderboard: [{ id: 'a', name: 'A', score: 1 }, { id: 'b', name: 'B', score: 1 }, { id: 'c', name: 'C', score: 0 }] }
describe('Birthday field points', () => {
  it('awards the frozen value to every correct answer, never placement points or duplicate results', () => {
    const board = legacyBirthdayBoard(); board.categories[0]!.cells[0]!.value = 750
    const active = startBirthdayCell(newBirthdayBoard(board), 'cell-1-1', 'quiz')
    const done = finishBirthdayCell(active, 'quiz', results, { game: 'brains' })
    expect(birthdayLeaderboard(done).map(p => p.points)).toEqual([750, 750])
    expect(() => finishBirthdayCell(done, 'quiz', results, { game: 'brains' })).toThrow()
    expect(readBirthdayBoard(JSON.stringify(done))).toEqual(done)
  })
  it('uses actual tied vote leaders, excludes pity points and gives nothing when no votes were cast', () => {
    const answer = { authors: { x: 'a', y: 'b', z: 'c' } }
    const winners = birthdayDrawingWinners({ tallies: [{ id: 'x', votes: 2 }, { id: 'y', votes: 2 }, { id: 'z', votes: 1 }] }, answer)
    expect(winners).toEqual(['a', 'b'])
    expect(birthdayDrawingWinners({ tallies: [{ id: 'x', votes: 0 }] }, answer)).toEqual([])
    const active = startBirthdayCell(newBirthdayBoard(legacyBirthdayBoard()), 'cell-2-1', 'draw')
    expect(finishBirthdayCell(active, 'draw', results, { game: 'draw', winnerIds: winners }).completed[0]!.scores.map(p => p.points)).toEqual([100, 100])
    expect(finishBirthdayCell(active, 'draw', results, { game: 'draw', winnerIds: [] }).completed[0]!.scores).toEqual([])
  })
})
describe('global bets derived from the existing tournament', () => {
  const players = ['a', 'b', 'c', 'd'].map(id => ({ id, name: id.toUpperCase() }))
  it('reserves exactly once, permits changing a funded pick, settles wins/losses, and recomputes corrections on refresh', () => {
    let t = openBetting(createTournament(players, () => .5), players)
    const m = currentMatch(t)!, bettor = m.betting!.eligible[0]!.id
    const base = { [bettor]: 10 }
    expect(canAffordGlobalBet({}, t, bettor)).toBe(false)
    expect(canAffordGlobalBet(base, t, bettor)).toBe(true)
    t = recordBet(t, m.betting!.id, bettor, m.slots[0]!)
    expect(globalBetBalance(base, t, bettor)).toBe(0)
    expect(canAffordGlobalBet(base, t, bettor)).toBe(true)
    t = recordBet(t, m.betting!.id, bettor, m.slots[1]!)
    expect(globalBetBalance(base, t, bettor)).toBe(0)
    t = confirmMatch(startMatch(t, m.id), m.id, m.slots[1]!)
    expect(globalBetBalance(base, t, bettor)).toBe(20)
    expect(() => confirmMatch(t, m.id, m.slots[1]!)).toThrow()
    expect(globalBetContributions(tournamentSchema.parse(JSON.parse(JSON.stringify(t))))).toEqual(globalBetContributions(t))
    t = correctWinner(t, m.id, m.slots[0]!)
    expect(globalBetBalance(base, t, bettor)).toBe(0)
    expect(globalBetContributions(t).get(bettor)).toBe(-10)
  })
  it('awards only the champion field value, carries bet net contributions once and refunds reset dependent bets', () => {
    let t = openBetting(createTournament(players, () => .5), players)
    const first = currentMatch(t)!
    while (currentMatch(t)) {
      const m = currentMatch(t)!
      t = recordBet(t, m.betting!.id, m.betting!.eligible[0]!.id, m.slots[0]!)
      t = openBetting(confirmMatch(startMatch(t, m.id), m.id, m.slots[0]!), players)
    }
    const outcome = birthdayTournamentOutcome(t)
    const board = legacyBirthdayBoard(); board.categories[2]!.cells[0]!.value = 500
    const active = startBirthdayCell(newBirthdayBoard(board), 'cell-3-1', 'versus')
    // Deliberately rank a bettor ahead of the actual champion.
    const ranking = { leaderboard: [...players].reverse().map(p => ({ ...p, score: 9999 })) }
    const done = finishBirthdayCell(active, 'versus', ranking, outcome)
    for (const p of players) expect(done.completed[0]!.scores.find(s => s.id === p.id)?.points ?? 0).toBe((outcome.winnerIds.includes(p.id) ? 500 : 0) + (globalBetContributions(t).get(p.id) ?? 0))
    expect(readBirthdayBoard(JSON.stringify(done))).toEqual(done)
    const corrected = correctWinner(t, first.id, first.slots[1]!, true)
    expect(bracket(corrected).at(-1)![0]!.betting).toBeUndefined()
    const retained = bracket(corrected).flat().filter(m => m.betting).reduce((n, m) => n + m.betting!.picks.length, 0)
    expect(retained).toBe(2)
    expect(() => birthdayTournamentOutcome(corrected)).toThrow(/abgeschlossen/)
  })
})
