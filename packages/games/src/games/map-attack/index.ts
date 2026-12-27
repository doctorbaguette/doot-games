import { defineGame } from '@doot-games/sdk'
import { mapAttackBlock } from '../../blocks/map-attack/block'

export const mapAttack = defineGame({
  manifest: {
    id: 'map-attack', name: 'MAP ATTACK', version: '0.1.0', author: 'Doot',
    description: 'Markiere gesuchte Orte auf einer interaktiven Karte.', capabilities: ['images', 'timer'], minPlayers: 1,
  },
  blocks: [mapAttackBlock],
  defaultConfig: { title: 'MAP ATTACK', rounds: [{ block: 'map-attack', content: mapAttackBlock.defaultContent() }] },
})
