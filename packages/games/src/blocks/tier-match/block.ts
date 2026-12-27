import { isEligible } from '@doot-games/engine'
import { defineBlock, tierMatchAssignmentsSchema, tierMatchObjectSchema, tierMatchSettingsSchema, z, type TierMatchAssignments } from '@doot-games/sdk'
import { mergeLeaderboards } from '../../runtime/derive'
import { readTierRanking, shuffleTierObjects, tierMatchScore } from './logic'
import TierMatchHost from './TierMatchHost.vue'
import TierMatchPresentation from './TierMatchPresentation.vue'
import TierMatchPlayer from './TierMatchPlayer.vue'

const schema = tierMatchSettingsSchema.extend({
  objects: z.array(tierMatchObjectSchema.extend({ image: z.string() })).min(1)
    .refine(objects => new Set(objects.map(object => object.id)).size === objects.length),
  solution: tierMatchAssignmentsSchema,
  revealImage: z.string(),
  maxPoints: z.number().int().min(0).max(1000000),
})
export type TierMatchContent = z.infer<typeof schema>
export interface TierMatchInput { assignments: TierMatchAssignments; confirmed: boolean }
export interface TierMatchReveal {
  solution: TierMatchAssignments
  revealImage: string
  rankings: Array<{ id: string; name: string; assignments: TierMatchAssignments; hits: number; points: number }>
}

export const tierMatchBlock = defineBlock<TierMatchContent, TierMatchInput>({
  kind: 'tier-match',
  name: 'TIER MATCH',
  contentSchema: schema,
  defaultContent: () => ({
    title: 'TIER MATCH', description: '', prompt: 'Rekonstruiere das geheime Ranking.',
    objects: [{ id: 'example', name: 'Beispielobjekt', image: '' }],
    solution: { example: 'A' }, revealImage: '', timer: 180, maxPoints: 500,
  }),
  solo: true,
  scoreFromReveal: true,
  defaultTimer: 180,
  emptyInput: () => ({ assignments: {}, confirmed: false }),
  timerOf: c => c.timer,
  PlayerInput: TierMatchPlayer,
  HostDisplay: TierMatchHost,
  Presentation: TierMatchPresentation,
  redactContent: c => ({ ...c, objects: shuffleTierObjects(c.objects.map(({ id, name, image }) => ({ id, name, image }))), solution: {}, revealImage: '' }),
  answerOf: c => ({ solution: c.solution, revealImage: c.revealImage }),
  revealSummary: ({ index = 0, content, inputs, answer, players }): TierMatchReveal => {
    const key = answer as Omit<TierMatchReveal, 'rankings'> | undefined
    const solution = key?.solution ?? {}
    const rankings = players.filter(p => isEligible(p.joinedAtIndex, index)).map(p => {
      const { assignments } = readTierRanking(content.objects, inputs.get(p.id))
      return { id: p.id, name: p.name, assignments, ...tierMatchScore(content.objects, assignments, solution, content.maxPoints) }
    })
    rankings.sort((a, b) => b.hits - a.hits || b.points - a.points || a.name.localeCompare(b.name))
    return { solution, revealImage: key?.revealImage ?? '', rankings }
  },
  aggregate: ctx => ({
    leaderboard: mergeLeaderboards(ctx.rounds.map(({ index, content }) => {
      const reveal = ctx.revealFor?.(index) as TierMatchReveal | undefined
      return { leaderboard: (reveal?.rankings ?? []).map(row => ({
        id: row.id, name: row.name, score: row.points, detail: `${row.hits} / ${content.objects.length} Treffer`,
      })) }
    })),
  }),
})
