import { legacyBirthdayBoard } from './legacyBirthdayBoard.fixture'
import { describe, expect, it } from 'vitest'
import { boardDefinitionSchema, defaultBoardBrains, defaultBoardDraw, publicBoard, type RevealContext } from '@doot-games/sdk'
import { guessBlock, resolveComposition } from '@doot-games/games'
import { birthdayGameForField } from './birthdayBoardGames'
import { freezeBirthdayShow, readBirthdayShow } from './birthdayShowSnapshot'
import type { GuessContent, GuessInput } from '../../../../packages/games/src/blocks/guess/block'

describe('authored birthday field contents', () => {
  it('uses the real Guess round, withholds solution and explanation, and reveals them afterwards', () => {
    const board = legacyBirthdayBoard()
    board.categories[0]!.cells[0]!.target.brains = { ...defaultBoardBrains(), prompt: 'Welche Farbe?', options: ['Rot', 'Blau', 'Grün', 'Gelb'].map(label => ({ label })), correct: 2, explanation: 'Grün ist die gesuchte Farbe.' }
    const { plugin, config } = birthdayGameForField('cell-1-1', board)
    const resolved = resolveComposition(plugin, config, 'TEST')
    const content = resolved.rounds[0]!.content as GuessContent
    expect(content).toMatchObject({ prompt: 'Welche Farbe?', correct: 2 })
    const redacted = guessBlock.redactContent!(content)
    expect(redacted.correct).toBe(-1); expect(redacted.explanation).toBe('')
    expect(JSON.stringify(publicBoard(board))).not.toMatch(/Grün|correct|explanation/)
    const answer = guessBlock.answerOf!(content)
    expect(answer).toMatchObject({ correct: 2, explanation: 'Grün ist die gesuchte Farbe.' })
    const reveal = guessBlock.revealSummary!({ content: redacted, answer } as RevealContext<GuessContent, GuessInput>)
    expect(reveal).toMatchObject({ correctIndex: 2, correctLabel: 'Grün', explanation: 'Grün ist die gesuchte Farbe.' })
  })
  it('freezes custom questions, prompts, image permissions and VERSUS settings; uses the existing blocks', () => {
    const board = legacyBirthdayBoard(), id = `img_${'a'.repeat(32)}`
    const url = `/api/media/${id}/image?key=${'b'.repeat(64)}`
    board.categories[0]!.cells[0]!.target.brains = { ...defaultBoardBrains(), imageId: id }
    board.categories[1]!.cells[0]!.target.draw = { ...defaultBoardDraw(), prompt: 'Unser Geburtstagsdrache', timer: 45, imageId: id }
    board.categories[2]!.cells[0]!.target.versus = { title: 'Nidhogg-Finale', description: 'Ran an die Controller!' }
    const urls = { [id]: url }
    const show = freezeBirthdayShow(board, 'saved', urls)
    board.categories[1]!.cells[0]!.target.draw!.prompt = 'Späterer Prompt'; urls[id] = 'changed'
    const restored = readBirthdayShow(JSON.stringify(show), 'saved')!
    const draw = birthdayGameForField('cell-2-1', restored.definition, restored.mediaUrls)
    expect(draw.config.rounds.map(r => r.block)).toEqual(['draw', 'drawvote'])
    expect(draw.config.rounds[0]!.content).toMatchObject({ prompt: 'Unser Geburtstagsdrache', timer: 45, image: url, liveGallery: false })
    const versus = birthdayGameForField('cell-3-1', restored.definition)
    expect(versus.plugin.manifest.id).toBe('external-challenge')
    expect(versus.config.rounds).toHaveLength(1)
    expect(versus.config.rounds[0]!.content).toMatchObject({ title: 'Nidhogg-Finale', description: 'Ran an die Controller!' })
    expect(JSON.stringify(show.state)).not.toContain(id)
    expect(JSON.stringify(show.state)).not.toContain('Geburtstagsdrache')
    expect(() => birthdayGameForField('cell-1-1', restored.definition)).toThrow(/Bild/)
  })
  it('validates four answers, a correct index and bounded time limits while accepting old boards', () => {
    const board = legacyBirthdayBoard()
    expect(boardDefinitionSchema.safeParse(board).success).toBe(true)
    board.categories[0]!.cells[0]!.target.brains = { ...defaultBoardBrains(), correct: 4 }
    expect(boardDefinitionSchema.safeParse(board).success).toBe(false)
    board.categories[0]!.cells[0]!.target.brains!.correct = 0
    board.categories[0]!.cells[0]!.target.brains!.options.pop()
    expect(boardDefinitionSchema.safeParse(board).success).toBe(false)
  })
})
