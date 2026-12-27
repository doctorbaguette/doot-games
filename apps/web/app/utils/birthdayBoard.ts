import { ratingToBoardPoints } from '@doot-games/games'
import { boardCells, publicBoard, publicBoardSchema, z, type BoardDefinition, type BoardGameType, type StandardResults } from '@doot-games/sdk'

export const BIRTHDAY_BOARD_CHANNEL = 'birthday-board/state'
export const BIRTHDAY_CELLS = [
  { id: 'brains', category: 'BRAINS', value: 100, title: 'Quizfrage', description: 'Eine Frage. Vier Antworten. Wer weiß es?' },
  { id: 'draw', category: 'DRAW', value: 200, title: 'Zeichnen & Abstimmen', description: 'Stifte bereit: Zeichnen, anschauen und den Favoriten wählen.' },
  { id: 'versus', category: 'VERSUS', value: 300, title: 'Nidhogg-Turnier', description: 'Das ganze K.-o.-Turnier mit Turnierbaum und Zuschauerwetten.' },
] as const
export const cellIdSchema = z.string().min(1).max(80)
export type BirthdayCellId = z.infer<typeof cellIdSchema>
const runSchema = z.object({ cellId: cellIdSchema, runId: z.string().min(1) })
const playerSchema = z.object({ id: z.string().min(1), name: z.string() })
const scoreSchema = playerSchema.extend({ points: z.number().int() })
export const birthdayBoardSchema = z.object({
  version: z.literal(1),
  sessionId: z.string().min(1),
  board: publicBoardSchema.optional(),
  started: z.boolean().optional(),
  active: runSchema.nullable(),
  lastRun: runSchema.nullable(),
  completed: z.array(runSchema.extend({ scores: z.array(scoreSchema), winners: z.array(playerSchema).optional() })).max(120),
  nextPickerId: z.string().min(1).optional(),
}).refine(s => new Set(s.completed.map(c => c.cellId)).size === s.completed.length
  && new Set(s.completed.map(c => c.runId)).size === s.completed.length
  && (!s.active || (!s.completed.some(c => c.cellId === s.active!.cellId || c.runId === s.active!.runId)
    && s.lastRun?.runId === s.active.runId && s.lastRun.cellId === s.active.cellId))
  && [...s.completed, ...(s.active ? [s.active] : []), ...(s.lastRun ? [s.lastRun] : [])]
    .every(run => (s.board ? boardCells(s.board) : BIRTHDAY_CELLS).some(c => c.id === run.cellId))
  && (!s.nextPickerId || s.completed.at(-1)?.winners?.some(winner => winner.id === s.nextPickerId)))
export type BirthdayBoardState = z.infer<typeof birthdayBoardSchema>
export function birthdayHasStarted(state: BirthdayBoardState): boolean {
  return state.started === true || state.lastRun !== null
}
export function executionId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
}
export function newBirthdayBoard(definition?: BoardDefinition, mediaUrls?: Record<string, string>): BirthdayBoardState {
  return { version: 1, sessionId: executionId(), ...(definition ? { board: publicBoard(definition, mediaUrls) } : {}), started: false, active: null, lastRun: null, completed: [] }
}
export function startBirthdayCell(state: BirthdayBoardState, cellId: BirthdayCellId, runId = executionId()): BirthdayBoardState {
  const cells = state.board ? boardCells(state.board) : BIRTHDAY_CELLS
  if (!cells.some(c => c.id === cellId) || state.active || state.completed.some(c => c.cellId === cellId || c.runId === runId)) throw new Error('Dieses Feld kann gerade nicht gestartet werden.')
  const run = { cellId, runId }
  return { ...state, started: true, active: run, lastRun: run }
}
export interface BirthdayOutcome {
  game: BoardGameType
  winnerIds?: string[]
  bets?: Array<{ id: string; name: string; points: number }>
  maxPoints?: number
  filmCount?: number
}
/** Read the existing vote reveal, not Doot's internal vote-share/pity scores. */
export function birthdayDrawingWinners(reveal: unknown, answer: unknown): string[] {
  const r = reveal as { tallies?: Array<{ id: string; votes: number; authorId?: string }> } | undefined
  const a = answer as { authors?: Record<string, string> } | undefined
  const top = Math.max(0, ...(r?.tallies ?? []).map(t => t.votes))
  return top > 0 ? [...new Set((r?.tallies ?? []).filter(t => t.votes === top).flatMap(t => {
    const id = t.authorId ?? a?.authors?.[t.id]
    return id ? [id] : []
  }))] : []
}
export function finishBirthdayCell(state: BirthdayBoardState, runId: string, results: StandardResults, outcome?: BirthdayOutcome): BirthdayBoardState {
  if (!state.active || state.active.runId !== runId) throw new Error('Dieses Ergebnis gehört nicht zum laufenden Feld.')
  const field = (state.board ? boardCells(state.board) : BIRTHDAY_CELLS).find(c => c.id === state.active!.cellId)!
  const maxPoints = outcome?.maxPoints ?? ('value' in field ? field.value : undefined)
  if (maxPoints === undefined) throw new Error('Das Punktelimit dieses Spiels fehlt.')
  const game = outcome?.game ?? (BIRTHDAY_CELLS.find(c => c.id === field.id)?.id ?? 'brains')
  const scores = new Map<string, { id: string; name: string; points: number }>()
  for (const e of results.leaderboard ?? []) {
    if (e.id && game === 'star-rating') {
      scores.set(e.id, { id: e.id, name: e.name, points: ratingToBoardPoints(e.score, outcome?.filmCount ?? 0, maxPoints) })
    }
    else if (e.id && (game === 'tier-match' || game === 'map-attack')) {
      scores.set(e.id, { id: e.id, name: e.name, points: Math.max(0, Math.min(maxPoints, Math.round(e.score))) })
    }
    else if (e.id && (game === 'brains' ? e.score > 0 : outcome?.winnerIds?.includes(e.id))) scores.set(e.id, { id: e.id, name: e.name, points: maxPoints })
  }
  for (const bet of outcome?.bets ?? []) scores.set(bet.id, { ...bet, points: (scores.get(bet.id)?.points ?? 0) + bet.points })
  const leaderboard = results.leaderboard ?? []
  const top = Math.max(0, ...leaderboard.map(entry => entry.score))
  const winners = leaderboard.flatMap(entry => entry.id && (outcome?.winnerIds
    ? outcome.winnerIds.includes(entry.id)
    : top > 0 && entry.score === top) ? [{ id: entry.id, name: entry.name }] : [])
  const completedState: BirthdayBoardState = {
    ...state, active: null,
    completed: [...state.completed, { ...state.active, scores: [...scores.values()], ...(winners.length ? { winners } : {}) }],
  }
  if (winners.length === 1) completedState.nextPickerId = winners[0]!.id
  else delete completedState.nextPickerId
  return completedState
}
export function birthdayLeaderboard(state: BirthdayBoardState) {
  const totals = new Map<string, { id: string; name: string; points: number }>()
  for (const cell of state.completed) for (const score of cell.scores) {
    totals.set(score.id, { ...score, points: (totals.get(score.id)?.points ?? 0) + score.points })
  }
  return [...totals.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
}
export function readBirthdayBoard(raw: string | null): BirthdayBoardState | null {
  try { const parsed = birthdayBoardSchema.safeParse(JSON.parse(raw ?? 'null')); return parsed.success ? parsed.data : null }
  catch { return null }
}
