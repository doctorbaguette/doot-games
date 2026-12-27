import { legacyBirthdayBoard } from './legacyBirthdayBoard.fixture'
import { describe, expect, it } from 'vitest'
import { boardDefinitionSchema, copyBirthdayBoard, createDefaultBoard, defaultBoardBrains, publicBoard } from '@doot-games/sdk'
import { birthdayBoardSchema, birthdayHasStarted, finishBirthdayCell, newBirthdayBoard, startBirthdayCell } from './birthdayBoard'
import { freezeBirthdayShow, readBirthdayShow, updateIdleBirthdayShow } from './birthdayShowSnapshot'
import { birthdayGameForField } from './birthdayBoardGames'

describe('prepared board and evening snapshot', () => {
  it('updates the central board between fields without starting a new room or changing an active game', () => {
    const board = createDefaultBoard()
    board.slots[0] = { id: 'quiz', label: 'Quiz', value: 100, target: { kind: 'builtin', game: 'brains' } }
    const show = freezeBirthdayShow(board, 'local-board')
    show.state = startBirthdayCell(show.state, 'quiz', 'run')
    const next = structuredClone(board)
    const imageId = `img_${'a'.repeat(32)}`
    next.slots[0]!.previewImageId = imageId
    const media = { [imageId]: `/api/media/${imageId}/image?key=${'b'.repeat(64)}` }
    expect(updateIdleBirthdayShow(show, next, media)).toBe(false)
    expect(show.mediaUrls).toEqual({})
    show.state = finishBirthdayCell(show.state, 'run', { headline: 'Quiz', leaderboard: [{ id: 'a', name: 'A', score: 1 }] },
      { game: 'brains', maxPoints: 100 })
    const sessionId = show.state.sessionId
    expect(updateIdleBirthdayShow(show, next, media)).toBe(true)
    expect(show.state.sessionId).toBe(sessionId)
    expect(show.state.completed[0]?.scores[0]?.points).toBe(100)
    expect(show.mediaUrls).toEqual(media)
    expect(updateIdleBirthdayShow(show, createDefaultBoard(), {})).toBe(false)
  })

  it('restores a lobby and a started show before the first field', () => {
    const show = freezeBirthdayShow(createDefaultBoard())
    expect(birthdayHasStarted(readBirthdayShow(JSON.stringify(show))!.state)).toBe(false)
    show.state.started = true
    expect(birthdayHasStarted(readBirthdayShow(JSON.stringify(show))!.state)).toBe(true)
    expect(show.state.lastRun).toBeNull()
  })
  it('starts with 16 empty slots and copies only selected games without changing the saved original', () => {
    const empty = createDefaultBoard()
    expect(empty.slots).toEqual(Array(16).fill(null))
    expect(() => startBirthdayCell(newBirthdayBoard(empty), 'missing')).toThrow()
    expect(boardDefinitionSchema.safeParse({ ...empty, slots: [] }).success).toBe(false)
    const legacy = legacyBirthdayBoard()
    const selected = legacy.categories[2]!.cells[4]!
    selected.previewImageId = `img_${'1'.repeat(32)}`
    const original = structuredClone(legacy)
    const copy = copyBirthdayBoard(legacy, [selected.id, 'cell-1-2'])
    expect(copy.slots[0]).toEqual(selected)
    expect(copy.slots[1]?.id).toBe('cell-1-2')
    expect(copy.slots.slice(2)).toEqual(Array(14).fill(null))
    copy.slots[0]!.value = 1
    expect(legacy).toEqual(original)
    expect(() => copyBirthdayBoard(legacy, [selected.id, selected.id])).toThrow()
    expect(() => copyBirthdayBoard(legacy, legacy.categories.flatMap(c => c.cells.map(f => f.id)).slice(0, 17))).toThrow()
  })

  it('plays all sixteen positions in any order, keeps private settings out of relay state and applies game scores once', () => {
    const board = createDefaultBoard()
    const media = { [`img_${'a'.repeat(32)}`]: `/api/media/img_${'a'.repeat(32)}/image?key=${'b'.repeat(64)}` }
    board.slots = board.slots.map((_, i) => ({
      id: `quiz-${i}`, label: `Spiel ${i + 1}`, value: 700 + i, previewImageId: Object.keys(media)[0]!,
      target: { kind: 'builtin', game: 'brains', brains: { ...defaultBoardBrains(), explanation: 'Private Lösung' } },
    }))
    const show = freezeBirthdayShow(board, 'grid', media)
    expect(show.state.board?.version).toBe(2)
    expect(JSON.stringify(show.state)).not.toMatch(/target|Private Lösung|value|previewImageId/)
    for (const cell of [...board.slots].reverse()) {
      const field = cell!
      const next = startBirthdayCell(show.state, field.id)
      const results = { leaderboard: [{ id: 'a', name: 'A', score: 1 }, { id: 'b', name: 'B', score: 1 }] }
      show.state = finishBirthdayCell(next, next.active!.runId, results, { game: 'brains', maxPoints: field.value })
      expect(show.state.completed.at(-1)).toMatchObject({ cellId: field.id, scores: expect.arrayContaining([expect.objectContaining({ points: field.value })]) })
      expect(show.state.completed.at(-1)?.winners?.map(winner => winner.id)).toEqual(['a', 'b'])
      expect(() => finishBirthdayCell(show.state, next.active!.runId, results)).toThrow()
    }
    show.state.nextPickerId = 'b'
    expect(readBirthdayShow(JSON.stringify(show), 'grid')?.state.completed).toHaveLength(16)
    expect(readBirthdayShow(JSON.stringify(show), 'grid')?.state.nextPickerId).toBe('b')
  })
  it('accepts legacy six-category boards and rejects duplicate IDs', () => {
    const board = legacyBirthdayBoard()
    expect(board.categories).toHaveLength(6)
    expect(board.categories.every(c => c.cells.length === 5)).toBe(true)
    expect(boardDefinitionSchema.safeParse(board).success).toBe(true)
    const duplicate = structuredClone(board)
    duplicate.categories[1]!.cells[0]!.id = duplicate.categories[0]!.cells[0]!.id
    expect(boardDefinitionSchema.safeParse(duplicate).success).toBe(false)
  })
  it('freezes target, name, order and values; later edits never change the current show or its recovery', () => {
    const template = legacyBirthdayBoard()
    const show = freezeBirthdayShow(template, 'pl_birthday')
    template.title = 'Changed next day'
    template.categories.reverse()
    template.categories.at(-1)!.cells[0]!.target.game = 'versus'
    template.categories.at(-1)!.cells[0]!.value = 999
    expect(show.definition!.title).toBe('Birthday Gameshow 2027')
    expect(birthdayGameForField('cell-1-1', show.definition).plugin.manifest.id).toBe('guess')
    expect(show.state.board).toMatchObject({ version: 1, categories: expect.arrayContaining([
      expect.objectContaining({ id: 'category-1', cells: expect.arrayContaining([expect.objectContaining({ id: 'cell-1-1', value: 100 })]) }),
    ]) })
    expect(readBirthdayShow(JSON.stringify(show), 'pl_birthday')).toEqual(show)
    expect(readBirthdayShow(JSON.stringify(show), 'another-board')).toBeNull()
    const nextShow = freezeBirthdayShow(template, 'pl_birthday')
    expect(nextShow.definition!.title).toBe('Changed next day')
    expect(nextShow.state.sessionId).not.toBe(show.state.sessionId)
  })
  it('publishes only display information and does not leak targets or future protected contents', () => {
    const board = legacyBirthdayBoard()
    const malicious = structuredClone(board) as unknown as { categories: Array<{ cells: Array<Record<string, unknown>> }> }
    malicious.categories[0]!.cells[0]!.question = { correct: 2, image: 'private-media' }
    const visible = publicBoard(malicious as unknown as typeof board)
    expect(JSON.stringify(visible)).not.toContain('target')
    expect(JSON.stringify(visible)).not.toContain('correct')
    expect(JSON.stringify(visible)).not.toContain('private-media')
    expect(boardDefinitionSchema.safeParse(malicious).success).toBe(false)
  })
  it('plays an arbitrary prepared field, preserves completion on refresh and retains the prototype', () => {
    const board = legacyBirthdayBoard()
    board.categories[0]!.cells[0]!.target.game = 'versus'
    const show = freezeBirthdayShow(board, 'saved')
    expect(birthdayGameForField('cell-1-1', show.definition).plugin.manifest.id).toBe('external-challenge')
    show.state = finishBirthdayCell(startBirthdayCell(show.state, 'cell-1-1', 'run'), 'run', { leaderboard: [{ id: 'a', name: 'A', score: 1000 }] })
    expect(readBirthdayShow(JSON.stringify(show), 'saved')!.state.completed).toHaveLength(1)
    expect(() => startBirthdayCell(show.state, 'cell-1-1')).toThrow()
    expect(() => startBirthdayCell(show.state, 'missing')).toThrow()
    const legacy = newBirthdayBoard()
    expect(readBirthdayShow(JSON.stringify(legacy))?.state).toEqual(legacy)
    expect(birthdayBoardSchema.safeParse(legacy).success).toBe(true)
    expect(birthdayGameForField('brains').plugin.manifest.id).toBe('guess')
  })
})
