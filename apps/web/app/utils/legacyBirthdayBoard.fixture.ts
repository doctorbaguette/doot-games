import type { BoardGameType, LegacyBoardDefinition } from '@doot-games/sdk'

/** Template used by boards saved before the free 4×4 layout. */
export function legacyBirthdayBoard(): LegacyBoardDefinition {
  const games: BoardGameType[] = ['brains', 'draw', 'versus']
  return {
    version: 1,
    title: 'Birthday Gameshow 2027',
    categories: ['BRAINS', 'DRAW', 'VERSUS', 'Kategorie 4', 'Kategorie 5', 'Kategorie 6'].map((name, column) => ({
      id: `category-${column + 1}`,
      name,
      cells: Array.from({ length: 5 }, (_, row) => ({
        id: `cell-${column + 1}-${row + 1}`, label: `Feld ${row + 1}`, value: (row + 1) * 100,
        target: { kind: 'builtin', game: games[column] ?? 'brains' },
      })),
    })),
  }
}
