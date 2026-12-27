import { z } from '@doot-games/sdk'

export const pointStake = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
export const wagerSchema = z.object({
  pick: z.string(),
  stake: pointStake,
})
export type Wager = z.infer<typeof wagerSchema>

export function validWager(wager: Wager, picks: readonly string[], balance: number, profitMultiplier: number) {
  return picks.includes(wager.pick) && wager.stake <= balance
    && Number.isSafeInteger(balance + wager.stake * profitMultiplier)
}

export function wagerDelta(wager: Wager, winner: string, profitMultiplier: number) {
  return wager.pick === winner ? wager.stake * profitMultiplier : -wager.stake
}
