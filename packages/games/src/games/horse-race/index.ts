import { defineGame } from '@doot-games/sdk'
import { horseRaceBlock } from '../../blocks/horse-race/block'

export const horseRace = defineGame({
  manifest: {
    id: 'horse-race', name: 'Pferderennen', version: '0.1.0', author: 'Doot',
    description: 'Drei physische Kartenrennen mit digitalen Punktewetten.',
    capabilities: [], minPlayers: 1,
  },
  blocks: [horseRaceBlock],
  defaultConfig: { title: 'Pferderennen', rounds: [{ block: 'horse-race', content: horseRaceBlock.defaultContent(), showStandings: false }] },
})
