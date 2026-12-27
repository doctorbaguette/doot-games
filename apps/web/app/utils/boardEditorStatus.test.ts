import { legacyBirthdayBoard } from './legacyBirthdayBoard.fixture'
import { describe, expect, it } from 'vitest'
import { defaultBoardBrains, defaultBoardDraw } from '@doot-games/sdk'
import { cellStatus } from './boardEditorStatus'

describe('board editor status', () => {
  it('derives empty, draft and complete from the active content', () => {
    const cell = legacyBirthdayBoard().categories[0]!.cells[0]!
    expect(cellStatus(cell)).toBe('Leer')
    cell.target.brains = defaultBoardBrains()
    cell.target.brains.options[0]!.label = ''
    expect(cellStatus(cell)).toBe('Entwurf')
    cell.target.brains.options[0]!.label = 'Vier'
    expect(cellStatus(cell)).toBe('Fertig')
    cell.target.game = 'draw'
    expect(cellStatus(cell)).toBe('Leer')
    cell.target.draw = defaultBoardDraw()
    expect(cellStatus(cell)).toBe('Fertig')
    cell.target.draw.timer = 1
    expect(cellStatus(cell)).toBe('Entwurf')
  })
})
