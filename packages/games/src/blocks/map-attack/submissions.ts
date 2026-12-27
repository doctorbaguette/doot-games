import type { GameComposition } from '@doot-games/sdk'
import { ownPrivateInput, protectPrivateInputs, sealPrivateInput, type Address } from '../../runtime/privateInputs'
import { mapAttackPublicSchema, readMapAttackInput, type MapAttackInput, type MapAttackPublic } from './logic'

export function sealMapAttackInput(content: MapAttackPublic, address: Address, input: MapAttackInput) {
  const checked = readMapAttackInput(content, input)
  if (checked) return sealPrivateInput('map-attack', content.hostKey, address, checked)
}

export function ownMapAttackInput(content: MapAttackPublic, address: Address, value: unknown) {
  return ownPrivateInput('map-attack', content.hostKey, address, value, raw => readMapAttackInput(content, raw))
}

export function protectMapAttackInputs(config: GameComposition, scope: string, owner = scope, fresh = false) {
  return protectPrivateInputs<MapAttackPublic>(config, scope, owner, fresh, 'map-attack', value => mapAttackPublicSchema.parse(value), readMapAttackInput)
}
