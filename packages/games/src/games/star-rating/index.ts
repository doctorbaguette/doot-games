import { defineGame } from '@doot-games/sdk'
import { starRatingBlock } from '../../blocks/star-rating/block'

export const starRating = defineGame({
  manifest: {
    id: 'star-rating', name: 'STAR RATING', version: '0.1.0', author: 'Doot',
    description: 'Erratet eine persönliche Sternebewertung auf einer Skala von 0,5 bis 5 Sternen.',
    capabilities: ['images', 'timer'], minPlayers: 1,
  },
  blocks: [starRatingBlock],
  defaultConfig: { title: 'STAR RATING', settings: { autoAdvance: false },
    rounds: [{ block: 'star-rating', content: starRatingBlock.defaultContent(), showStandings: false }] },
})
