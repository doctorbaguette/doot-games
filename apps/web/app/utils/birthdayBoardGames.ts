import { drawBlock, getPlugin, guessBlock } from '@doot-games/games'
import { boardCells, starRatingReady } from '@doot-games/sdk'
import type { BoardDefinition, BoardGameType, GameComposition } from '@doot-games/sdk'

/** Host-only definitions. The public board never publishes answers/configs. */
export function birthdayGame(cell: BoardGameType) {
  const id = cell === 'brains' ? 'guess' : cell === 'draw' ? 'sketch-spot' : cell === 'versus' ? 'external-challenge' : cell
  const plugin = getPlugin(id)
  if (!plugin) throw new Error(`Spiel ${id} ist nicht registriert.`)
  let config: GameComposition
  if (cell === 'brains') config = {
    title: 'BRAINS – Quizfrage', settings: { firstToJoinDrives: false },
    rounds: [{ block: 'guess', content: { ...guessBlock.defaultContent(), subject: 'Birthday Gameshow 2027', prompt: 'Wie viele Flächen hat ein gewöhnlicher Spielwürfel?', timer: null, options: [4, 6, 8, 12].map(n => ({ label: String(n) })), correct: 1 } }],
  }
  else if (cell === 'draw') config = {
    title: 'DRAW – Zeichnen & Abstimmen', settings: { firstToJoinDrives: false },
    rounds: [
      { block: 'draw', content: { ...drawBlock.defaultContent(), prompt: 'Zeichne einen Dinosaurier auf einer Geburtstagsparty!', liveGallery: false, timer: 90 } },
      { block: 'drawvote', from: [0], content: { ...plugin.blocks.find(b => b.kind === 'drawvote')!.defaultContent(), prompt: 'Welcher Geburtstags-Dino gewinnt?', timer: 30 } },
    ],
  }
  else config = { ...plugin.defaultConfig, settings: { ...plugin.defaultConfig.settings, firstToJoinDrives: false } }
  return { plugin, config }
}

export function birthdayGameForField(cellId: string, definition?: BoardDefinition, mediaUrls: Record<string, string> = {}) {
  if (!definition) {
    if (!['brains', 'draw', 'versus'].includes(cellId)) throw new Error('Unbekanntes Prototyp-Feld.')
    return birthdayGame(cellId as BoardGameType)
  }
  const field = boardCells(definition).find(c => c.id === cellId)
  if (!field) throw new Error('Das Feld ist nicht Teil der eingefrorenen Show-Konfiguration.')
  const game = birthdayGame(field.target.game)
  const image = (id?: string) => {
    if (!id) return ''
    if (!mediaUrls[id]) throw new Error('Das ausgewählte Bild konnte nicht geladen werden. Bitte die gespeicherte Show erneut öffnen.')
    return mediaUrls[id]!
  }
  const { brains, draw, versus } = field.target
  if (field.target.game === 'brains' && brains) {
    const { imageId, ...question } = brains
    game.config.rounds[0]!.content = { ...(game.config.rounds[0]!.content as object), ...question, subject: definition.title, image: image(imageId) }
  }
  if (field.target.game === 'draw' && draw) {
    game.config.rounds[0]!.content = { ...(game.config.rounds[0]!.content as object), prompt: draw.prompt, timer: draw.timer, image: image(draw.imageId) }
    game.config.rounds[1]!.content = { ...(game.config.rounds[1]!.content as object), prompt: 'Welche Zeichnung gewinnt?', timer: draw.voteTimer ?? 30 }
  }
  if (field.target.game === 'versus' && versus) {
    game.config.title = versus.title
    game.config.rounds[0]!.content = { ...(game.config.rounds[0]!.content as object), ...versus }
  }
  if (field.target.game === 'star-rating') {
    const rating = field.target['star-rating']
    if (!rating || !starRatingReady(rating)) {
      const missing = rating?.films.filter(film => film.rating === null).map(film => film.title).join(', ')
      throw new Error(missing ? `Fehlende Sternebewertung: ${missing}. Bitte im Board-Editor ergänzen.` : 'Bitte STAR RATING im Board-Editor konfigurieren.')
    }
    game.config = {
      title: rating.title, settings: { ...game.config.settings, autoAdvance: false },
      rounds: rating.films.map(film => ({
        block: 'star-rating', showStandings: false,
        content: { movie: film.title, year: film.year, question: rating.question, poster: image(film.imageId),
          timer: rating.timer, correct: film.rating, moderation: film.moderation },
      })),
    }
  }
  if (field.target.game === 'horse-race') {
    game.config.rounds = [{ block: 'horse-race', showStandings: false, content: { partyEnabled: field.target['horse-race']?.partyEnabled ?? false } }]
  }
  const photoRoyale = field.target['photo-royale']
  if (field.target.game === 'photo-royale' && photoRoyale) {
    game.config.title = photoRoyale.title
    game.config.rounds = [{ block: 'photo-royale', content: { ...photoRoyale, maxPoints: field.value } }]
  }
  const tierMatch = field.target['tier-match']
  if (field.target.game === 'tier-match' && tierMatch) {
    const { objects, revealImageId, ...settings } = tierMatch
    game.config.title = settings.title
    game.config.rounds = [{ block: 'tier-match', content: {
      ...settings,
      maxPoints: field.value,
      objects: objects.map(object => ({ id: object.id, name: object.name, image: image(object.imageId) })),
      solution: Object.fromEntries(objects.map(object => [object.id, object.tier!])),
      revealImage: image(revealImageId),
    } }]
  }
  const mapAttack = field.target['map-attack']
  if (field.target.game === 'map-attack' && mapAttack) {
    const { imageId, ...settings } = mapAttack
    game.config.title = settings.title
    game.config.rounds = [{ block: 'map-attack', showStandings: false, content: {
      ...settings, image: image(imageId), pinCount: settings.solution.length, maxPoints: field.value,
    } }]
  }
  if (definition.version === 2 && field.target.game !== 'star-rating') game.config.title = field.label
  return game
}
