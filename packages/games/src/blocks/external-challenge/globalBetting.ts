import type { ComputedRef, InjectionKey } from 'vue'
import { bracket, champion, scoringPlayers, tournamentSchema, type Tournament } from './tournament'

/** Optional Birthday adapter. Ordinary Doot games do not provide this key. */
export const BIRTHDAY_POINTS_KEY: InjectionKey<ComputedRef<Record<string, number>>> = Symbol('birthday-points')
export const GLOBAL_BET_STAKE = 10
export const GLOBAL_BET_RETURN = 20

/** Derived contributions, never incremental credits. Pending picks reserve their
 * stake immediately; removing dependent matches refunds their removed picks. */
export function globalBetContributions(t: Tournament): Map<string, number> {
  const scores = new Map<string, number>()
  for (const m of bracket(t).flat()) {
    if (m.status === 'bye') continue
    for (const p of m.betting?.picks ?? []) {
      const points = -GLOBAL_BET_STAKE + (m.status === 'completed' && m.winnerId === p.pickId ? GLOBAL_BET_RETURN : 0)
      scores.set(p.playerId, (scores.get(p.playerId) ?? 0) + points)
    }
  }
  return scores
}
export function globalBetBalance(base: Record<string, number>, t: Tournament, id: string): number {
  return (base[id] ?? 0) + (globalBetContributions(t).get(id) ?? 0)
}
export function canAffordGlobalBet(base: Record<string, number>, t: Tournament, id: string): boolean {
  // Changing a saved pick must not charge a second stake.
  const pending = bracket(t).flat().find(m => m.status === 'pending' && m.slots.every(Boolean))
  return !!pending?.betting?.picks.some(p => p.playerId === id) || globalBetBalance(base, t, id) >= GLOBAL_BET_STAKE
}
export function birthdayTournamentOutcome(value: unknown) {
  const t = tournamentSchema.parse(value)
  const winner = champion(t)
  if (!winner) throw new Error('Das Turnier ist noch nicht abgeschlossen.')
  const names = new Map(scoringPlayers(t).map(p => [p.id, p.name]))
  return { game: 'versus' as const, winnerIds: [winner.id], bets: [...globalBetContributions(t)].map(([id, points]) => ({ id, name: names.get(id) ?? id, points })) }
}
