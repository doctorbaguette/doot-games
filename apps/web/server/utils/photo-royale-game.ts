import { bracket, champion, confirmMatch, createKnockout, currentMatch, roundName, startMatch, type Tournament } from '@doot-games/games/knockout'
import type { PhotoAction, PhotoBracketMatch, PhotoRoyaleConfig, PhotoRoyaleView, PhotoSide, PhotoStage, PhotoVote } from '@doot-games/sdk'

const REVEAL_STEP_MS = 850
const OWNER_INTRO_MS = 850

export interface PhotoPlayer {
  id: string
  name: string
  credential?: string
  entry?: { image: string; excluded: boolean }
}
export type PhotoActor = 'host' | PhotoPlayer
interface Duel {
  id: string
  slots: [string, string]
  deadline: number
  votes: Array<{ player: string; side: PhotoSide }>
  hostVote?: PhotoSide
  reveal?: { started: number; steps: PhotoVote[]; skipped?: true; winner?: PhotoSide }
}
export interface PhotoGame {
  config: PhotoRoyaleConfig
  uploadUntil: number
  uploadClosed: boolean
  roster: string[]
  players: PhotoPlayer[]
  tournament?: Tournament
  duel?: Duel
  empty?: boolean
  cleared?: boolean
}

export function newPhotoGame(config: PhotoRoyaleConfig, now: number): PhotoGame {
  return { config, uploadUntil: now + config.uploadSeconds * 1000, uploadClosed: false, roster: [], players: [] }
}

function revealedSteps(duel: Duel, now: number) {
  const reveal = duel.reveal!
  return reveal.skipped ? reveal.steps.length : Math.max(0, Math.min(reveal.steps.length, Math.floor((now - reveal.started - OWNER_INTRO_MS) / REVEAL_STEP_MS) + 1))
}

function presentationDone(duel: Duel, now: number) {
  const reveal = duel.reveal!
  return !!reveal.skipped || now >= reveal.started + OWNER_INTRO_MS + reveal.steps.length * REVEAL_STEP_MS
}

export function photoStage(game: PhotoGame, now: number): PhotoStage {
  if (game.empty) return 'empty'
  const duel = game.duel
  if (duel?.reveal) {
    if (!presentationDone(duel, now)) return 'revealing'
    if (!duel.reveal.winner) return 'tie'
    return game.tournament && champion(game.tournament) ? 'final' : 'decision'
  }
  if (duel) return now < duel.deadline ? 'vote' : 'locked'
  if (game.tournament) return 'between'
  return game.uploadClosed || now >= game.uploadUntil ? 'review' : 'upload'
}

export function photoVoteTotals(votes: PhotoVote[]) {
  return votes.reduce((totals, vote) => {
    totals[vote.side] += vote.weight
    return totals
  }, { A: 0, B: 0 })
}

function shuffle<T>(values: T[], random: () => number) {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const entry = result[i]!
    result[i] = result[j]!
    result[j] = entry
  }
  return result
}

export class PhotoError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}
function requireStage(allowed: unknown, message = 'Diese Aktion ist in der aktuellen Phase nicht verfügbar.'): asserts allowed {
  if (!allowed) throw new PhotoError(409, message)
}

function commitWinner(game: PhotoGame, side: PhotoSide) {
  const duel = game.duel!
  duel.reveal!.winner = side
  game.tournament = confirmMatch(game.tournament!, duel.id, duel.slots[side === 'A' ? 0 : 1])
}

function startDuel(game: PhotoGame, now: number) {
  const next = currentMatch(game.tournament!)
  requireStage(next?.slots[0] && next.slots[1])
  game.tournament = startMatch(game.tournament!, next.id)
  game.duel = { id: next.id, slots: [next.slots[0], next.slots[1]], deadline: now + game.config.voteSeconds * 1000, votes: [] }
}

function eligiblePhotos(game: PhotoGame) {
  return game.players.filter(player => player.entry && !player.entry.excluded)
}

export function canAutoStartPhoto(game: PhotoGame, now: number) {
  return photoStage(game, now) === 'review' && eligiblePhotos(game).length >= 2
}

export function autoStartPhoto(game: PhotoGame, now: number, random = Math.random) {
  if (!canAutoStartPhoto(game, now)) return
  const participants = shuffle(eligiblePhotos(game), random).map(({ id }, index) => ({ id, name: `Foto ${index + 1}` }))
  game.tournament = createKnockout(participants, random)
  startDuel(game, now)
}

export function applyPhotoAction(game: PhotoGame, actor: PhotoActor, command: PhotoAction, now: number, random = Math.random) {
  const stage = photoStage(game, now)
  const duel = game.duel
  if (command.action === 'vote') {
    requireStage(duel && duel.id === command.match, 'Dieses Duell ist bereits vorbei.')
    const priorVote = actor === 'host' ? duel.hostVote : duel.votes.find(vote => vote.player === actor.id)?.side
    if (priorVote === command.side) return
    requireStage(stage === 'vote', 'Die Abstimmung ist geschlossen.')
    requireStage(!priorVote, 'Du hast für dieses Duell bereits abgestimmt.')
    if (actor === 'host') duel.hostVote = command.side
    else {
      if (duel.slots.includes(actor.id)) throw new PhotoError(403, 'Die Bildbesitzer stimmen in ihrem eigenen Duell nicht ab.')
      duel.votes.push({ player: actor.id, side: command.side })
    }
    return
  }
  if (actor !== 'host') throw new PhotoError(403, 'Diese Aktion ist dem Host vorbehalten.')
  switch (command.action) {
    case 'roster':
      game.roster = [...new Set(command.players.map(player => player.id))]
      for (const player of command.players) {
        const existing = game.players.find(member => member.id === player.id)
        if (!existing) game.players.push(player)
        else if (!existing.credential) existing.name = player.name
      }
      // Drop departed guests who never activated Photo Royale.
      game.players = game.players.filter(player => player.credential || game.roster.includes(player.id))
      break
    case 'authorize': {
      const player = game.players.find(member => member.id === command.player)
      if (!player || !game.roster.includes(player.id)) throw new PhotoError(403, 'Der Spieler ist noch nicht im Raum.')
      if (player.credential && player.credential !== command.digest) throw new PhotoError(409, 'Dieser Spieler ist bereits verbunden.')
      if (game.players.some(member => member.id !== player.id && member.credential === command.digest)) throw new PhotoError(409, 'Dieser Zugang ist bereits vergeben.')
      player.credential = command.digest
      break
    }
    case 'close-upload':
      requireStage(stage === 'upload' || stage === 'review')
      game.uploadClosed = true
      autoStartPhoto(game, now, random)
      break
    case 'reopen-upload':
      requireStage(stage === 'review')
      game.uploadClosed = false
      game.uploadUntil = now + game.config.uploadSeconds * 1000
      break
    case 'exclude': {
      requireStage(stage === 'upload' || stage === 'review')
      const entry = game.players.find(player => player.id === command.id)?.entry
      requireStage(entry, 'Für diesen Spieler liegt kein Bild vor.')
      entry.excluded = command.excluded
      break
    }
    case 'finish-empty':
      requireStage(stage === 'review' && game.players.filter(player => player.entry && !player.entry.excluded).length < 2)
      game.empty = true
      break
    case 'start-duel': {
      requireStage((stage === 'between' || stage === 'decision') && game.tournament)
      startDuel(game, now)
      break
    }
    case 'close-vote':
      requireStage(duel && duel.id === command.match && (stage === 'vote' || stage === 'locked'))
      duel.deadline = Math.min(now, duel.deadline)
      break
    case 'reveal': {
      requireStage(duel && duel.id === command.match && stage === 'locked')
      const steps: PhotoVote[] = shuffle(duel.votes, random).map(vote => ({
        id: vote.player, name: game.players.find(player => player.id === vote.player)!.name, side: vote.side, weight: 1,
      }))
      if (duel.hostVote) steps.push({ name: 'Host', side: duel.hostVote, weight: game.config.hostWeight, host: true })
      const totals = photoVoteTotals(steps)
      duel.reveal = { started: now, steps }
      if (totals.A !== totals.B) commitWinner(game, totals.A > totals.B ? 'A' : 'B')
      break
    }
    case 'skip':
      requireStage(duel?.reveal && duel.id === command.match && stage === 'revealing')
      duel.reveal.skipped = true
      break
    case 'tie-break':
      requireStage(duel && duel.id === command.match && stage === 'tie')
      commitWinner(game, command.side)
      break
    case 'clear-photos':
      requireStage(stage === 'final' || stage === 'empty')
      game.cleared = true
      break
  }
}

export function photoView(game: PhotoGame, actor: PhotoActor | null, now: number, asset: (id: string) => string): PhotoRoyaleView {
  const stage = photoStage(game, now)
  const isHost = actor === 'host'
  const byId = new Map(game.players.map(player => [player.id, player]))
  const duel = game.duel
  const proposed = game.tournament
  const discloseWinner = stage === 'decision' || stage === 'final'
  const masked = proposed && duel?.reveal?.winner && !discloseWinner
    ? { ...proposed, matches: proposed.matches.map(match => match.id === duel.id ? { ...match, status: 'running' as const, winnerId: null } : match) }
    : proposed
  const rounds = masked ? bracket(masked) : []
  const labels = new Map(masked?.players.map(player => [player.id, player.name]))
  const finished = stage === 'final' && proposed ? champion(proposed) : undefined
  const image = (id: string) => !game.cleared && byId.get(id)?.entry ? asset(byId.get(id)!.entry!.image) : ''
  const myChoice = isHost ? duel?.hostVote : actor ? duel?.votes.find(vote => vote.player === actor.id)?.side : undefined
  const matches = rounds.flat()
  const current = matches.find(match => match.id === duel?.id)
  return {
    config: game.config, stage, serverNow: now, cleared: !!game.cleared,
    deadline: stage === 'upload' ? game.uploadUntil : stage === 'vote' ? duel?.deadline : undefined,
    submitted: eligiblePhotos(game).length,
    completed: matches.filter(match => match.status === 'completed').length,
    total: matches.filter(match => match.status !== 'bye').length,
    canVote: stage === 'vote' && !myChoice && !!duel && (isHost || (!!actor && !duel.slots.includes(actor.id))),
    choice: myChoice,
    ...(!isHost && actor?.entry ? { ownUrl: image(actor.id), excluded: actor.entry.excluded } : {}),
    ...(finished ? { champion: { id: finished.id, name: byId.get(finished.id)!.name, url: image(finished.id) } } : {}),
    ...(isHost ? { host: {
      roster: game.players.map(player => ({ id: player.id, name: player.name, status: !player.entry ? 'waiting' : player.entry.excluded ? 'excluded' : 'submitted' })),
      voteCount: (duel?.votes.length ?? 0) + Number(!!duel?.hostVote),
      entries: stage === 'upload' || stage === 'review' ? game.players.flatMap(player => player.entry ? [{
        id: player.id, name: player.name, excluded: player.entry.excluded, url: image(player.id),
      }] : []) : [],
    } } : {}),
    ...(masked ? { rounds: rounds.map(round => ({
      title: roundName(round.length),
      matches: round.map((match): PhotoBracketMatch => ({
        id: match.id, status: match.status, slots: match.slots.map(id => id ? labels.get(id)! : null) as [string | null, string | null],
        winner: match.winnerId ? labels.get(match.winnerId)! : null,
        ...(finished ? {
          revealedPlayers: match.slots.map(id => id ? { id, name: byId.get(id)!.name } : null) as NonNullable<PhotoBracketMatch['revealedPlayers']>,
          ...(match.winnerId ? { revealedWinnerId: match.winnerId } : {}),
        } : {}),
      })),
    })) } : {}),
    ...(duel && current ? { duel: {
      id: duel.id, round: roundName(rounds[current.round]!.length),
      number: matches.filter(match => match.status !== 'bye').findIndex(match => match.id === duel.id) + 1,
      isFinal: rounds[current.round]!.length === 1,
      pictures: [image(duel.slots[0]), image(duel.slots[1])],
      ...(duel.reveal ? {
        owners: [byId.get(duel.slots[0])!.name, byId.get(duel.slots[1])!.name] as [string, string],
        ownerIds: duel.slots,
        votes: duel.reveal.steps.slice(0, revealedSteps(duel, now)),
        ...(discloseWinner ? { winner: duel.reveal.winner } : {}),
      } : {}),
    } } : {}),
  }
}

export function canReadPhoto(game: PhotoGame, actor: PhotoActor | null, image: string): boolean {
  if (game.cleared) return false
  if (actor === 'host') return game.players.some(player => player.entry?.image === image)
  return actor?.entry?.image === image || !!game.duel?.slots.some(id =>
    game.players.some(player => player.id === id && !player.entry?.excluded && player.entry?.image === image))
}
