import { z } from '@doot-games/sdk'
import { validWager, wagerDelta, wagerSchema, type Wager } from './fixedOdds'

export const horses = [
  { id: 'pik', symbol: '♠', name: 'Pik' },
  { id: 'herz', symbol: '♥', name: 'Herz' },
  { id: 'karo', symbol: '♦', name: 'Karo' },
  { id: 'kreuz', symbol: '♣', name: 'Kreuz' },
] as const
const suitIds = horses.map(horse => horse.id)
export type Suit = typeof suitIds[number]
export const isSuit = (id: string): id is Suit => suitIds.some(suit => suit === id)

export type RacePlayer = { id: string; name: string; balance: number }
export type RaceBet = Wager & { id: string }
export type PartyBet = Wager & { id: string }
export type Race = {
  number: number
  window: string
  players: RacePlayer[]
  bets: RaceBet[]
  partyBets: PartyBet[]
  phase: 'open' | 'closed' | 'reveal' | 'settled'
  winner: Suit | null
}
export type HorseRaceContent = { partyEnabled: boolean; races?: Race[] }
export const horseRaceConfig = z.object({ partyEnabled: z.boolean().default(false) })
export const partyStake = z.number().int().min(0).max(10)
const requestSchema = z.union([
  z.object({ kind: z.literal('points'), wager: wagerSchema }),
  z.object({ kind: z.literal('party'), wager: z.object({ pick: z.string(), stake: partyStake }).nullable() }),
])
export const horseRaceChannel = (index: number, window: string, player: string, kind: string) => `horse-race/bets/${index}/${window}/${player}/${kind}`
export const multiplier = (number: number) => number === 3 ? 2 : 1
export const safeStake = (balance: number, number: number) =>
  Math.min(balance, Math.floor((Number.MAX_SAFE_INTEGER - balance) / multiplier(number)))

export function acceptRaceBet(race: Race, index: number, key: string, raw: unknown, partyEnabled: boolean): Race {
  const request = requestSchema.safeParse(raw)
  if (!request.success) return race
  const { kind, wager } = request.data
  const player = race.players.find(player => horseRaceChannel(index, race.window, player.id, kind) === key)
  if (!player) return race
  if (kind === 'party') {
    if (!partyEnabled || (wager && (race.phase !== 'open' || !isSuit(wager.pick)))) return race
    if (wager && race.partyBets.some(bet => bet.id === player.id && bet.pick === wager.pick && bet.stake === wager.stake)) return race
    const others = race.partyBets.filter(bet => bet.id !== player.id)
    if (!wager && others.length === race.partyBets.length) return race
    return { ...race, partyBets: wager ? [...others, { ...wager, id: player.id }] : others }
  }
  if (race.phase !== 'open' || !validWager(wager, suitIds, player.balance, multiplier(race.number))) return race
  if (race.bets.some(bet => bet.id === player.id && bet.pick === wager.pick && bet.stake === wager.stake)) return race
  return { ...race, bets: [...race.bets.filter(entry => entry.id !== player.id), { ...wager, id: player.id }] }
}

export function raceResults(race: Race) {
  if (!race.winner || (race.phase !== 'reveal' && race.phase !== 'settled')) return []
  const winner = race.winner
  const partyWinners = race.partyBets.filter(bet => bet.pick === winner)
    .map(bet => bet.id).sort()
  const pool = race.partyBets.reduce((total, bet) => total + (bet.pick !== winner ? bet.stake : 0), 0)
  return race.players.map(player => {
    const bet = race.bets.find(bet => bet.id === player.id)
    const partyBet = race.partyBets.find(bet => bet.id === player.id)
    const points = bet ? wagerDelta(bet, winner, multiplier(race.number)) : 0
    const partyRank = partyWinners.indexOf(player.id)
    return {
      ...player, points, total: player.balance + points, won: bet?.pick === winner,
      party: !partyBet ? null : partyRank < 0
        ? { lost: partyBet.stake, distribute: 0 }
        : { lost: 0, distribute: Math.floor(pool / partyWinners.length) + Number(partyRank < pool % partyWinners.length) },
    }
  })
}

export function settledRaceBets(races: readonly Race[]) {
  const totals = new Map<string, { id: string; name: string; points: number }>()
  for (const race of races) {
    if (race.phase !== 'settled') continue
    for (const { id, name, points } of raceResults(race)) {
      totals.set(id, { id, name, points: (totals.get(id)?.points ?? 0) + points })
    }
  }
  return [...totals.values()]
}

export function openRace(races: readonly Race[], window: string, players: { id: string; name: string }[], base: Record<string, number>): Race | undefined {
  if (races.length >= 3 || races.some(race => race.phase !== 'settled')) return
  const totals = new Map(settledRaceBets(races).map(row => [row.id, row.points]))
  return {
    number: races.length + 1, window, phase: 'open', winner: null, bets: [], partyBets: [],
    players: players.map(({ id, name }) => ({ id, name, balance: Math.max(0, (base[id] ?? 0) + (totals.get(id) ?? 0)) })),
  }
}
