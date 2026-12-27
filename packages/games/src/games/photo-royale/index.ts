import { defineGame } from '@doot-games/sdk'
import { photoRoyaleBlock } from '../../blocks/photo-royale/block'

export const photoRoyale = defineGame({
  manifest: {
    id: 'photo-royale', name: 'PHOTO ROYALE', version: '0.1.0', author: 'Doot',
    description: 'Schickt eure besten Galeriefotos ins K.-o.-Turnier.',
    capabilities: ['images', 'timer'], minPlayers: 2,
  },
  blocks: [photoRoyaleBlock],
  defaultConfig: { title: 'PHOTO ROYALE', rounds: [{ block: 'photo-royale', content: photoRoyaleBlock.defaultContent() }] },
})
