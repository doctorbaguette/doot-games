import { describe, expect, it } from 'vitest'
import { defaultPhotoRoyale, photoActionSchema } from '@doot-games/sdk'
import { applyPhotoAction, autoStartPhoto, newPhotoGame, photoStage, photoView, photoVoteTotals, type PhotoGame } from './photo-royale-game'

const asset = (id: string) => '/photo/' + id
const config = { ...defaultPhotoRoyale(), uploadSeconds: 5, voteSeconds: 5 }
function gameWithPhotos(count: number) {
  const game = newPhotoGame(config, 1000)
  game.players = Array.from({ length: count + 2 }, (_, index) => ({
    id: 'guest-' + index, name: 'Spieler ' + index,
    ...(index < count ? { entry: { image: 'p-' + index, excluded: false } } : {}),
  }))
  return game
}
function draw(game: PhotoGame) {
  autoStartPhoto(game, 6000, () => .65)
}

describe('PHOTO ROYALE phases', () => {
  it.each([2, 3, 5, 8, 16])('finishes every elimination with %i submissions', count => {
    const game = gameWithPhotos(count)
    expect(photoStage(game, 5999)).toBe('upload')
    expect(photoStage(game, 6000)).toBe('review')
    draw(game)
    const result = photoView(game, 'host', 6000, asset)
    expect(result.total).toBe(count - 1)
    expect(result.rounds?.[0]?.matches.filter(m => m.status === 'bye')).toHaveLength(2 ** Math.ceil(Math.log2(count)) - count)
    let now = 6000
    for (let n = 0; n < count - 1; n++) {
      if (n > 0) applyPhotoAction(game, 'host', { action: 'start-duel' }, now)
      const match = game.duel!.id
      applyPhotoAction(game, 'host', { action: 'vote', match, side: 'A' }, now)
      now += 5000
      expect(photoStage(game, now)).toBe('locked')
      applyPhotoAction(game, 'host', { action: 'reveal', match }, now)
      applyPhotoAction(game, 'host', { action: 'skip', match }, now)
      const view = photoView(game, 'host', now, asset)
      expect(view.completed).toBe(n + 1)
      expect(view.duel?.winner).toBe('A')
      expect(view.duel?.number).toBe(n + 1)
    }
    const final = photoView(game, 'host', now, asset)
    expect(final.stage).toBe('final')
    expect(final.champion?.url).toMatch(/^\/photo\/p-/)
    expect(final.rounds?.[0]?.matches[0]?.revealedPlayers?.some(Boolean)).toBe(true)
    expect(() => applyPhotoAction(game, 'host', { action: 'start-duel' }, now)).toThrow()
  })

  it('discloses owners and named votes only as they are presented, with the host weight last', () => {
    const game = gameWithPhotos(3)
    draw(game)
    const [ownerId] = game.duel!.slots
    const owner = game.players.find(p => p.id === ownerId)!
    const voter = game.players[3]!
    const second = game.players[4]!
    const match = game.duel!.id
    const vote = { action: 'vote', match, side: 'B' } as const
    expect(() => applyPhotoAction(game, owner, vote, 6100)).toThrow(/eigenen Duell/)
    applyPhotoAction(game, voter, vote, 6100)
    applyPhotoAction(game, voter, vote, 6200)
    expect(() => applyPhotoAction(game, voter, { ...vote, side: 'A' }, 6300)).toThrow(/bereits/)
    applyPhotoAction(game, second, vote, 6200)
    applyPhotoAction(game, 'host', { ...vote, side: 'A' }, 6200)
    const live = photoView(game, voter, 6400, asset)
    expect(live).toMatchObject({ choice: 'B', canVote: false })
    expect(live.duel?.owners).toBeUndefined()
    expect(live.duel?.ownerIds).toBeUndefined()
    expect(live.duel?.votes).toBeUndefined()
    expect(live.rounds?.flatMap(round => round.matches).some(match => !!match.revealedPlayers)).toBe(false)
    expect(JSON.stringify(live)).not.toContain(ownerId)
    expect(JSON.stringify(live)).not.toContain(second.id)
    expect(live.host).toBeUndefined()
    expect(JSON.stringify(live)).not.toContain(owner.name)
    expect(photoView(game, 'host', 6400, asset).host?.voteCount).toBe(3)
    applyPhotoAction(game, 'host', { action: 'close-vote', match }, 7000)
    expect(photoView(game, voter, 7000, asset).duel?.votes).toBeUndefined()
    applyPhotoAction(game, 'host', { action: 'reveal', match }, 8000, () => 0)
    expect(photoView(game, voter, 8000, asset).duel).toMatchObject({ owners: expect.arrayContaining([owner.name]), ownerIds: game.duel!.slots, votes: [] })
    expect(photoView(game, voter, 8850, asset).duel?.votes).toEqual([{ id: second.id, name: second.name, side: 'B', weight: 1 }])
    const almost = photoView(game, voter, 9700, asset)
    expect(almost.duel?.votes).toHaveLength(2)
    expect(almost.completed).toBe(0)
    expect(almost.duel?.winner).toBeUndefined()
    const hostBeat = photoView(game, voter, 10550, asset)
    expect(hostBeat.duel?.votes?.at(-1)).toEqual({ name: 'Host', side: 'A', weight: 3, host: true })
    expect(photoVoteTotals(hostBeat.duel!.votes!)).toEqual({ A: 3, B: 2 })
    expect(photoView(game, voter, 11400, asset).duel?.winner).toBe('A')
  })

  it('preserves a tie until the host decides, even when skipping the animation', () => {
    const game = gameWithPhotos(2)
    draw(game)
    const match = game.duel!.id
    applyPhotoAction(game, 'host', { action: 'close-vote', match }, 6100)
    applyPhotoAction(game, 'host', { action: 'reveal', match }, 6200)
    expect(photoStage(game, 6200)).toBe('revealing')
    applyPhotoAction(game, 'host', { action: 'skip', match }, 6200)
    expect(photoStage(game, 6200)).toBe('tie')
    expect(() => applyPhotoAction(game, game.players[2]!, { action: 'tie-break', match, side: 'B' }, 6201)).toThrow()
    applyPhotoAction(game, 'host', { action: 'tie-break', match, side: 'B' }, 6201)
    expect(photoView(game, 'host', 6201, asset).champion?.id).toBe(game.duel?.slots[1])
    expect(() => applyPhotoAction(game, 'host', { action: 'tie-break', match, side: 'A' }, 6202)).toThrow()
  })

  it.each([0, 1])('keeps %i photos when reopening or ending without points', count => {
    const game = gameWithPhotos(count)
    autoStartPhoto(game, 6000)
    expect(photoStage(game, 6000)).toBe('review')
    applyPhotoAction(game, 'host', { action: 'reopen-upload' }, 7000)
    expect(photoView(game, 'host', 7000, asset).submitted).toBe(count)
    expect(photoStage(game, 7000)).toBe('upload')
    applyPhotoAction(game, 'host', { action: 'close-upload' }, 7100)
    applyPhotoAction(game, 'host', { action: 'finish-empty' }, 7200)
    expect(photoView(game, 'host', 7200, asset)).toMatchObject({ stage: 'empty', submitted: count })
  })

  it('uses the same command schema for host and player HTTP requests', () => {
    expect(photoActionSchema.parse({ action: 'vote', match: 'r0-m0', side: 'B' })).toMatchObject({ action: 'vote' })
    expect(photoActionSchema.safeParse({ action: 'vote', match: 'r0-m0', side: 'C' }).success).toBe(false)
    expect(photoActionSchema.parse({ action: 'reopen-upload' })).toEqual({ action: 'reopen-upload' })
  })
})
