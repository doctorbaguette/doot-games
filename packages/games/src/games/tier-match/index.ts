import { defineGame } from '@doot-games/sdk'
import { tierMatchBlock } from '../../blocks/tier-match/block'

export const tierMatch = defineGame({
  manifest: {
    id: 'tier-match', name: 'TIER MATCH', version: '0.1.0', author: 'Doot',
    description: 'Rekonstruiere eine geheime Tierlist.', capabilities: ['images', 'timer'], minPlayers: 1,
  },
  blocks: [tierMatchBlock],
  defaultConfig: { title: 'TIER MATCH', rounds: [{ block: 'tier-match', content: tierMatchBlock.defaultContent() }] },
})
