import type { LoadedGame } from '@doot-games/engine'
import type { GameComposition } from '@doot-games/sdk'
import { protectMapAttackInputs } from '../blocks/map-attack/submissions'
import { protectStarRatingInputs } from '../blocks/star-rating/logic'

export function protectGameInputs(config: GameComposition, scope: string, owner = scope, fresh = false):
  Pick<LoadedGame, 'publishConfig' | 'readInput' | 'restoreInputs'> {
  const map = protectMapAttackInputs(config, scope, owner, fresh)
  const rating = protectStarRatingInputs((map.publishConfig as unknown as GameComposition | undefined) ?? config, scope, owner, fresh)
  return {
    ...(rating.publishConfig || map.publishConfig ? { publishConfig: rating.publishConfig ?? map.publishConfig } : {}),
    readInput: (index, player) => rating.readInput?.(index, player) ?? map.readInput?.(index, player),
    restoreInputs: () => [...(map.restoreInputs?.() ?? []), ...(rating.restoreInputs?.() ?? [])],
  }
}
