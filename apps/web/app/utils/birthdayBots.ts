import type { RelayValue } from '@doot-games/engine'
import { betChannel, horseRaceChannel, horses, safeStake, type HorseRaceContent, canAffordGlobalBet, currentMatch, mapAttackBotInput, mapAttackPublicSchema, sealRating, starRatingPublicSchema, sealMapAttackInput, tournamentSchema } from '@doot-games/games'
import { tierMatchTiers, type RoundInstance } from '@doot-games/sdk'

export type BotSpeed = 'instant' | 'fast' | 'realistic'
export function botRandom(seed: string) {
  let state = 2166136261
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619)
  return () => {
    state = Math.imul(1664525, state) + 1013904223 | 0
    return (state >>> 0) / 4294967296
  }
}
export function botDelay(speed: BotSpeed, random: () => number, remaining?: number) {
  const ms = speed === 'instant' ? 0 : speed === 'fast' ? 1000 + random() * 2000 : 5000 + random() * 15000
  return remaining === undefined ? ms : Math.min(ms, Math.max(0, remaining - 900))
}
const pick = <T>(items: readonly T[], random: () => number) => items[Math.floor(random() * items.length)]

interface InputContext {
  instance: RoundInstance
  content: unknown
  player: string
  index?: number
  authors?: Record<string, string>
  random: () => number
}
const inputAdapters: Record<string, (ctx: InputContext) => RelayValue | undefined> = {
  guess: ({ content, random }) => {
    const options = (content as { options?: unknown[] }).options
    return options?.length ? { choice: Math.floor(random() * options.length) } : undefined
  },
  'tier-match': ({ content, random }) => {
    const objects = (content as { objects?: { id: string }[] }).objects
    if (!objects?.length) return
    return { assignments: Object.fromEntries(objects.map(({ id }) => [id, pick(tierMatchTiers, random)!])), confirmed: true }
  },
  'star-rating': ({ content, player, index = 0, random }) => {
    const parsed = starRatingPublicSchema.safeParse(content)
    if (parsed.success) return sealRating(parsed.data, { index, player }, { steps: 1 + Math.floor(random() * 10) })
  },
  'map-attack': ({ content, player, index = 0, random }) => {
    const publicContent = mapAttackPublicSchema.safeParse(content)
    if (!publicContent.success) return
    const input = mapAttackBotInput(publicContent.data, random)
    if (input) return sealMapAttackInput(publicContent.data, { index, player }, input)
  },
  draw: ({ random }) => ({
    strokes: [{
      color: `hsl(${Math.floor(random() * 360)}, 72%, 44%)`, size: .023,
      points: Array.from({ length: 5 }, () => ({ x: .12 + .76 * random(), y: .12 + .76 * random() })),
    }],
  }),
  drawvote: ({ content, player, authors, random }) => {
    if (!authors) return
    const options = (content as { options?: { id: string }[] }).options ?? []
    const choice = pick(options.filter(option => authors[option.id] && authors[option.id] !== player), random)
    return choice && { choice: choice.id }
  },
}
export function botInput(ctx: InputContext) {
  return inputAdapters[ctx.instance.block]?.(ctx)
}

export function botBet(value: unknown, round: number, player: string, totals: Record<string, number>, random: () => number) {
  const tournament = tournamentSchema.safeParse((value as { tournament?: unknown } | undefined)?.tournament)
  if (!tournament.success) return
  const match = currentMatch(tournament.data)
  const window = match?.betting
  if (match?.status !== 'pending' || !window?.eligible.some(p => p.id === player)
    || window.picks.some(p => p.playerId === player) || !canAffordGlobalBet(totals, tournament.data, player)) return
  const pickId = pick(match.slots, random)
  if (pickId) return { channel: betChannel(round, window.id, player), pickId }
}

export function botHorseBet(value: unknown, index: number, id: string, random: () => number) {
  const race = (value as HorseRaceContent | undefined)?.races?.at(-1)
  if (race?.phase !== 'open' || race.bets.some(bet => bet.id === id)) return
  const player = race.players.find(player => player.id === id)
  const horse = pick(horses, random)
  if (!player || !horse) return
  return {
    channel: horseRaceChannel(index, race.window, id, 'points'),
    wager: { pick: horse.id, stake: Math.floor(random() * (safeStake(player.balance, race.number) + 1)) },
  }
}
