import { describe, expect, it } from 'vitest'
import { boardDefinitionSchema, boardMediaIds, createDefaultBoard, publicBoard } from '@doot-games/sdk'
import { getPlugin, protectGameInputs, redactGameConfig, sealRating } from '@doot-games/games'
import { ratingStandings, ratingToBoardPoints, ratingUnits } from '../../../../packages/games/src/blocks/star-rating/logic'
import { birthdayLeaderboard, finishBirthdayCell, newBirthdayBoard, startBirthdayCell } from './birthdayBoard'
import { birthdayGameForField } from './birthdayBoardGames'
import { botInput } from './birthdayBots'
import { cellStatus } from './boardEditorStatus'
import { defaultStarRating, emptyRatingFilm } from './starRatingPreset'

describe('STAR RATING', () => {
  it('saves the private eight-film draft and blocks launch until the missing solution is provided', () => {
    const draft = defaultStarRating()
    draft.films = Array.from({ length: 8 }, (_, index) => ({
      ...emptyRatingFilm(), title: `Testfilm ${index + 1}`, rating: index === 6 ? null : 8,
    }))
    draft.films[0]!.moderation.notes = 'Private Regienotiz'
    draft.films[0]!.moderation.viewings = [{ date: '12.03.2016', rating: 7, rewatch: true }]
    const board = createDefaultBoard()
    const imageId = 'img_' + 'a'.repeat(32)
    draft.films[0]!.imageId = imageId
    const field = { id: 'rating', label: 'Geschmackssache', value: 750,
      target: { kind: 'builtin', game: 'star-rating', 'star-rating': draft } } as const
    board.slots[0] = field
    expect(boardDefinitionSchema.safeParse(board).success).toBe(true)
    expect(boardMediaIds(board)).toEqual([imageId])
    expect(cellStatus(field)).toBe('Entwurf')
    expect(JSON.stringify(publicBoard(board))).not.toContain('Private Regienotiz')
    expect(() => birthdayGameForField('rating', board)).toThrow('Testfilm 7')
    draft.films.splice(6, 1)
    expect(cellStatus(field)).toBe('Fertig')
    const game = birthdayGameForField('rating', board, { [imageId]: '/test-poster' })
    expect(game.config.rounds).toHaveLength(7)
    const serialized = JSON.stringify(redactGameConfig(game.plugin, game.config))
    expect(serialized).toContain('/test-poster')
    expect(serialized).not.toContain('12.03.2016')
    expect(serialized).not.toContain('Private Regienotiz')
    expect(serialized).not.toContain('"correct":8')
  })

  it('scores half-stars exactly and converts only the final total to board points', () => {
    expect([ratingUnits(9, 9), ratingUnits(9, 8), ratingUnits(9, 10), ratingUnits(9, 7), ratingUnits(9), ratingUnits(9, 8.5)]).toEqual([2,1,1,0,0,0])
    expect(ratingToBoardPoints(8, 8, 750)).toBe(750)
    expect(ratingToBoardPoints(7.5, 8, 750)).toBe(703)
    const rows = ratingStandings([{ correct: 9, rows: [{ id: 'a', name: 'A', steps: 9, units: 2 }] },
      { correct: 8, rows: [{ id: 'a', name: 'A', steps: 9, units: 1 }] }])
    const board = createDefaultBoard()
    board.slots[0] = { id: 'rating', label: 'Filmquiz', value: 750, target: { kind: 'builtin', game: 'star-rating' } }
    const started = startBirthdayCell(newBirthdayBoard(board), 'rating', 'rating-run')
    const completed = finishBirthdayCell(started, 'rating-run', { headline: 'Filmquiz', leaderboard: rows },
      { game: 'star-rating', maxPoints: 750, filmCount: 8 })
    expect(birthdayLeaderboard(completed)[0]?.points).toBe(141)
  })

  it('encrypts bot and phone inputs, rejects wrong addresses and restores only the latest accepted wager', () => {
    const plugin = getPlugin('star-rating')!
    const config = redactGameConfig(plugin, plugin.defaultConfig)
    const protection = protectGameInputs(config, 'rating-test')
    const instance = (protection.publishConfig as unknown as typeof config).rounds[0]!
    const content = instance.content as Parameters<typeof sealRating>[0]
    const open = protection.readInput?.(0, 'id')
    const bot = botInput({ instance, content, player: 'id', random: () => .55 })
    expect(bot).not.toHaveProperty('steps')
    expect(open?.(bot!)).toEqual({ steps: 6 })
    expect(protection.readInput?.(0, 'other')?.(bot!)).toBeUndefined()
    const revision = sealRating(content, { index: 0, player: 'id' }, { steps: 9 })!
    expect(open?.(revision)).toEqual({ steps: 9 })
    expect(protectGameInputs(config, 'rating-test').restoreInputs?.()).toEqual([[0, 'id', { steps: 9 }]])
  })
})
