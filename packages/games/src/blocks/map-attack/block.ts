import { isEligible } from '@doot-games/engine'
import { defaultMapAttackSettings, defineBlock, mapAttackSolutionSchema, validateMapAttackSolution, type z } from '@doot-games/sdk'
import { mergeLeaderboards } from '../../runtime/derive'
import MapAttackHost from './MapAttackHost.vue'
import MapAttackHostView from './MapAttackHostView.vue'
import MapAttackPlayer from './MapAttackPlayer.vue'
import { formatMapDistance, mapAttackPublicSchema, rankMapAttack, type MapAttackInput, type MapAttackReveal } from './logic'

const schema = mapAttackPublicSchema.extend({ solution: mapAttackSolutionSchema }).superRefine((config, ctx) => {
  validateMapAttackSolution(config, ctx)
  if (config.pinCount !== config.solution.length) {
    ctx.addIssue({ code: 'custom', path: ['pinCount'], message: 'Die Pin-Anzahl muss der Anzahl der Lösungsstandorte entsprechen.' })
  }
})
type MapAttackContent = z.infer<typeof schema>

export const mapAttackBlock = defineBlock<MapAttackContent, MapAttackInput>({
  kind: 'map-attack',
  name: 'MAP ATTACK',
  contentSchema: schema,
  defaultContent: () => ({
    ...defaultMapAttackSettings(), prompt: 'Wo steht die Nürnberger Kaiserburg?',
    image: '', maxPoints: 500, pinCount: 1, solution: [{ lng: 11.07587, lat: 49.45781, name: 'Kaiserburg' }],
  }),
  solo: true,
  scoreFromReveal: true,
  defaultTimer: 120,
  timerOf: content => content.timer,
  emptyInput: () => ({ pins: [], confirmed: false }),
  PlayerInput: MapAttackPlayer,
  HostDisplay: MapAttackHost,
  Presentation: MapAttackHostView,
  redactContent: content => ({ ...mapAttackPublicSchema.parse(content), solution: [] }),
  answerOf: content => content.solution,
  revealSummary: ({ index = 0, content, answer, inputs, players }) => rankMapAttack(
    content, (answer as MapAttackContent['solution'] | undefined) ?? [],
    players.filter(player => isEligible(player.joinedAtIndex, index)), inputs,
  ),
  aggregate: ctx => ({
    leaderboard: mergeLeaderboards(ctx.rounds.map(({ index, content }) => ({
      leaderboard: ((ctx.revealFor?.(index) as MapAttackReveal | undefined)?.rankings ?? []).map(row => ({
        id: row.id, name: row.name, score: row.points, detail: content.mode === 'find-all' ? `${row.hits}/${content.pinCount} Treffer`
          : row.distance === null ? 'Kein Pin gesetzt' : formatMapDistance(row.distance),
      })),
    }))),
  }),
})
