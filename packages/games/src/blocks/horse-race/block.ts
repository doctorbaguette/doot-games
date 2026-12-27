import { defineBlock } from '@doot-games/sdk'
import HorseRaceHost from './HorseRaceHost.vue'
import HorseRacePlayer from './HorseRacePlayer.vue'
import HorseRacePresentation from './HorseRacePresentation.vue'
import { horseRaceConfig, settledRaceBets, type HorseRaceContent } from './race'

export const horseRaceBlock = defineBlock<HorseRaceContent, null>({
  kind: 'horse-race', name: 'Pferderennen',
  contentSchema: horseRaceConfig,
  defaultContent: () => ({ partyEnabled: false }),
  emptyInput: () => null,
  solo: true,
  HostDisplay: HorseRaceHost,
  PlayerInput: HorseRacePlayer,
  Presentation: HorseRacePresentation,
  aggregate: ({ rounds }) => ({
    leaderboard: settledRaceBets(rounds.flatMap(({ content }) => content.races ?? []))
      .map(({ id, name, points }) => ({ id, name, score: points })),
  }),
})
