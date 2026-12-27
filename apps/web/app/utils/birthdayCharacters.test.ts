import { legacyBirthdayBoard } from './legacyBirthdayBoard.fixture'
import { describe, expect, it } from 'vitest'
import { boardDefinitionSchema, boardMediaIds, publicBoard } from '@doot-games/sdk'
import { assignCharacter, firstAvailableCharacter, birthdayCharactersSchema, type BirthdayCharacters } from './birthdayCharacters'
import { freezeBirthdayShow, readBirthdayShow } from './birthdayShowSnapshot'
import { startBirthdayCell } from './birthdayBoard'

const state: BirthdayCharacters = {
  sessionId: 'show', locked: false, choices: [{ id: 'fox', name: 'Fuchs', image: null }, { id: 'pilot', name: 'Pilot', image: null }],
  assignments: {},
}

describe('Birthday characters', () => {
  it('reserves one character per player in order and releases the previous one on a successful switch', () => {
    const first = assignCharacter(state, 'p_first', 'fox')
    const afterFirst = { ...state, assignments: first.assignments }
    expect(first.status).toBe('ok')
    expect(assignCharacter(afterFirst, 'p_second', 'fox')).toEqual({ status: 'taken', assignments: first.assignments })
    const second = assignCharacter(afterFirst, 'p_second', 'pilot')
    const both = { ...state, assignments: second.assignments }
    expect(firstAvailableCharacter(both)).toBeNull()
    expect(firstAvailableCharacter(afterFirst, 1)).toBeNull()
    expect(firstAvailableCharacter(afterFirst, 0)).toBe('pilot')
    expect(assignCharacter(both, 'p_first', 'pilot').assignments).toEqual({ p_first: 'fox', p_second: 'pilot' })
    const release = assignCharacter(both, 'p_second', null)
    const swap = assignCharacter({ ...state, assignments: release.assignments }, 'p_first', 'pilot')
    expect(swap.assignments).toEqual({ p_first: 'pilot', p_second: null })
    expect(firstAvailableCharacter({ ...state, assignments: swap.assignments })).toBe('fox')
    expect(assignCharacter(state, 'p_first', 'invalid').status).toBe('unknown')
  })

  it('keeps existing choices after start and lets late arrivals and the host assign free characters', () => {
    const locked = { ...state, locked: true, assignments: { p_first: 'pilot' } }
    expect(assignCharacter(locked, 'p_first', 'fox').status).toBe('locked')
    expect(assignCharacter(locked, 'p_second', 'fox').status).toBe('ok')
    expect(assignCharacter(locked, 'p_second', 'pilot').status).toBe('taken')
    expect(assignCharacter(locked, 'p_second', 'pilot', true).status).toBe('taken')
    expect(assignCharacter(locked, 'p_second', null, true).assignments).toEqual({ p_first: 'pilot', p_second: null })
    expect(assignCharacter(locked, 'p_second', 'fox', true).assignments).toEqual({ p_first: 'pilot', p_second: 'fox' })
    expect(firstAvailableCharacter({ ...state, choices: [] })).toBeNull()
    expect(birthdayCharactersSchema.safeParse({ ...state, assignments: { aa: 'fox', bb: 'fox' } }).success).toBe(false)
  })

  it('preserves independent frozen configurations and stable assignments through restore', () => {
    const board = legacyBirthdayBoard()
    const imageId = 'img_' + '1'.repeat(32)
    board.characters = [{ id: 'fox', name: 'Fuchs', imageId }]
    expect(boardDefinitionSchema.safeParse({ ...board, characters: [board.characters[0], board.characters[0]] }).success).toBe(false)
    expect(boardMediaIds(board)).toEqual([imageId])
    expect(publicBoard(board)).not.toHaveProperty('characters')
    const snapshot = freezeBirthdayShow(board, 'board:test', { [imageId]: '/favicon.svg' })
    snapshot.characterAssignments = { p_one: 'fox', p_two: null }
    snapshot.state = startBirthdayCell(snapshot.state, board.categories[0]!.cells[0]!.id)
    board.characters[0]!.name = 'Umbenannt'
    const json = JSON.stringify(snapshot)
    const recovered = readBirthdayShow(json, 'board:test')
    expect(recovered?.definition?.characters?.[0]?.name).toBe('Fuchs')
    expect(recovered?.characterAssignments).toEqual(snapshot.characterAssignments)
    expect(readBirthdayShow(json, 'board')).toBeNull()
    expect(boardDefinitionSchema.parse(legacyBirthdayBoard())).not.toHaveProperty('characters')
  })
})
