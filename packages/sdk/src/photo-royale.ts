import { z } from 'zod'

export const photoRoyaleConfigSchema = z.object({
  title: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(2000),
  uploadSeconds: z.number().int().min(5).max(600),
  voteSeconds: z.number().int().min(5).max(180),
  hostWeight: z.number().int().min(1).max(20),
})
export type PhotoRoyaleConfig = z.infer<typeof photoRoyaleConfigSchema>
export function defaultPhotoRoyale(): PhotoRoyaleConfig {
  return { title: 'PHOTO ROYALE', prompt: 'Finde das lustigste Bild in deiner Galerie.', uploadSeconds: 180, voteSeconds: 20, hostWeight: 3 }
}

export const photoSideSchema = z.enum(['A', 'B'])
export type PhotoSide = z.infer<typeof photoSideSchema>
export type PhotoStage = 'upload' | 'review' | 'between' | 'vote' | 'locked' | 'revealing' | 'tie' | 'decision' | 'final' | 'empty'

export interface PhotoVote {
  id?: string
  name: string
  side: PhotoSide
  weight: number
  host?: true
}
export interface PhotoDuelView {
  id: string
  round: string
  number: number
  isFinal: boolean
  pictures: [string, string]
  owners?: [string, string]
  ownerIds?: [string, string]
  votes?: PhotoVote[]
  winner?: PhotoSide
}
export interface PhotoBracketMatch {
  id: string
  slots: [string | null, string | null]
  status: 'pending' | 'running' | 'completed' | 'bye'
  winner: string | null
  revealedPlayers?: [{ id: string; name: string } | null, { id: string; name: string } | null]
  revealedWinnerId?: string
}
export interface PhotoRoyaleView {
  config: PhotoRoyaleConfig
  stage: PhotoStage
  deadline?: number
  serverNow: number
  duel?: PhotoDuelView
  rounds?: Array<{ title: string; matches: PhotoBracketMatch[] }>
  submitted: number
  completed: number
  total: number
  ownUrl?: string
  excluded?: boolean
  choice?: PhotoSide
  canVote: boolean
  champion?: { id: string; name: string; url: string }
  host?: {
    roster: Array<{ id: string; name: string; status: 'waiting' | 'submitted' | 'excluded' }>
    voteCount: number
    entries: Array<{ id: string; name: string; url: string; excluded: boolean }>
  }
  cleared: boolean
}

export const photoRosterSchema = z.object({ action: z.literal('roster'), players: z.array(z.object({ id: z.string().min(1).max(100), name: z.string().trim().min(1).max(100) })).max(250) })
export const photoActionSchema = z.discriminatedUnion('action', [
  photoRosterSchema,
  z.object({ action: z.literal('authorize'), player: z.string().min(1).max(100), digest: z.string().regex(/^[a-f0-9]{64}$/) }),
  z.object({ action: z.literal('exclude'), id: z.string().min(1), excluded: z.boolean() }),
  z.object({ action: z.enum(['close-upload', 'reopen-upload', 'finish-empty', 'start-duel', 'clear-photos']) }),
  z.object({ action: z.enum(['close-vote', 'reveal', 'skip']), match: z.string() }),
  z.object({ action: z.enum(['vote', 'tie-break']), match: z.string(), side: photoSideSchema }),
])
export type PhotoAction = z.infer<typeof photoActionSchema>
