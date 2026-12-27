import { isEligible } from '@doot-games/engine'
import { defaultRatingModeration, defaultRatingQuestion, defineBlock, ratingModerationSchema, ratingSteps, type z } from '@doot-games/sdk'
import { ratingStandings, ratingUnits, starRatingPublicSchema, type RatingInput, type RatingReveal } from './logic'
import StarRatingHost from './StarRatingHost.vue'
import StarRatingPlayer from './StarRatingPlayer.vue'
import StarRatingStage from './StarRatingStage.vue'

const schema = starRatingPublicSchema.extend({ correct: ratingSteps.nullable(), moderation: ratingModerationSchema })
export type StarRatingContent = z.infer<typeof schema>
export const starRatingBlock = defineBlock<StarRatingContent, RatingInput | null>({
  kind: 'star-rating', name: 'STAR RATING',
  scoring: 'Exakt richtig gibt 1 Punkt, ein halber Stern daneben gibt 0,5 Punkte.',
  contentSchema: schema,
  defaultContent: () => ({ movie: 'Beispielfilm', year: null, question: defaultRatingQuestion, poster: '', timer: 20,
    correct: null, moderation: defaultRatingModeration() }),
  defaultTimer: 20,
  timerOf: content => content.timer,
  emptyInput: () => null,
  ownTimedInput: true,
  scoreFromReveal: true,
  PlayerInput: StarRatingPlayer,
  HostDisplay: StarRatingHost,
  Presentation: StarRatingStage,
  redactContent: content => ({ ...starRatingPublicSchema.parse(content), correct: null, moderation: defaultRatingModeration() }),
  answerOf: content => content.correct,
  revealSummary: ({ index = 0, inputs, answer, players }) => {
    const correct = ratingSteps.safeParse(answer)
    if (!correct.success) return undefined
    return {
      correct: correct.data,
      rows: players.filter(player => isEligible(player.joinedAtIndex, index)).map(({ id, name }) => {
        const steps = inputs.get(id)?.steps ?? null
        return { id, name, steps, units: ratingUnits(correct.data, steps ?? undefined) }
      }),
    } satisfies RatingReveal
  },
  aggregate: ctx => ({
    leaderboard: ratingStandings(ctx.rounds.map(({ index }) => ctx.revealFor?.(index) as RatingReveal | undefined)),
  }),
})
