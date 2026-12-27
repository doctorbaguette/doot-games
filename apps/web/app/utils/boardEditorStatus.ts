import { starRatingReady, boardBrainsSchema, boardDrawSchema, boardMapAttackSchema, boardTierMatchSchema, boardCellSchema, photoRoyaleConfigSchema, type BoardCell } from '@doot-games/sdk'

export function cellStatus(cell: BoardCell): 'Leer' | 'Entwurf' | 'Fertig' {
  if (cell.target.game === 'star-rating') return starRatingReady(cell.target['star-rating']) && boardCellSchema.safeParse(cell).success ? 'Fertig' : 'Entwurf'
  if (cell.target.game === 'horse-race') return boardCellSchema.safeParse(cell).success ? 'Fertig' : 'Entwurf'
  const payload = cell.target[cell.target.game]
  if (!payload) return cell.description?.trim() || !/^Feld \d+$/.test(cell.label) ? 'Entwurf' : 'Leer'
  const validContent = cell.target.game === 'map-attack' ? boardMapAttackSchema.safeParse(payload).success
    : cell.target.game === 'brains' ? boardBrainsSchema.safeParse(payload).success
    : cell.target.game === 'draw' ? boardDrawSchema.safeParse(payload).success
      : cell.target.game === 'tier-match' ? boardTierMatchSchema.safeParse(payload).success
        : cell.target.game === 'photo-royale' ? photoRoyaleConfigSchema.safeParse(payload).success
          : !!cell.target.versus?.title.trim() && cell.target.versus.title.length <= 120 && cell.target.versus.description.length <= 2000
  return validContent && boardCellSchema.safeParse(cell).success ? 'Fertig' : 'Entwurf'
}
