import { photoActionSchema, photoRosterSchema, photoRoyaleConfigSchema, z } from '@doot-games/sdk'
import { PhotoError } from '../../../utils/photo-royale-game'
import { photoContext, photoRoute, readPhotoJson, setPhotoCookie } from '../../../utils/photo-royale-http'
import { photoCredentialDigest, photoRoyaleRepo, photoSecretPattern } from '../../../utils/photo-royale-repo'

const secretSchema = z.string().regex(photoSecretPattern)
const createSchema = z.object({
  action: z.literal('create'), room: z.string().regex(/^[A-Z0-9]{4}$/),
  secret: secretSchema, config: photoRoyaleConfigSchema,
  roster: photoRosterSchema,
})
const joinSchema = z.object({
  action: z.literal('join'), player: z.string().min(1).max(100),
  secret: secretSchema,
})

export default photoRoute(async event => {
  const { id, host, secret } = photoContext(event)
  const raw = await readPhotoJson(event)
  const repo = await photoRoyaleRepo()
  const action = (raw as { action?: string } | null)?.action
  if (action === 'create' && host) {
    const input = createSchema.safeParse(raw)
    if (!input.success) throw new PhotoError(400, 'Ungültige Spielkonfiguration.')
    await repo.create(id, input.data.room, input.data.secret, input.data.config, input.data.roster.players)
    setPhotoCookie(event, id, true, input.data.secret)
    return repo.view(id, input.data.secret, true)
  }
  if (action === 'prepare' && !host) {
    const secret = secretSchema.safeParse((raw as { secret?: unknown }).secret)
    if (!secret.success) throw new PhotoError(400, 'Ungültiger Spielzugang.')
    return { digest: photoCredentialDigest(secret.data) }
  }
  if (action === 'join' && !host) {
    const input = joinSchema.safeParse(raw)
    if (!input.success) throw new PhotoError(400, 'Ungültiger Spielzugang.')
    await repo.join(id, input.data.player, input.data.secret)
    setPhotoCookie(event, id, false, input.data.secret)
    return repo.view(id, input.data.secret, false)
  }
  const input = photoActionSchema.safeParse(raw)
  if (!input.success) throw new PhotoError(400, 'Ungültige Spielaktion.')
  await repo.command(id, secret, host, input.data)
  return repo.view(id, secret, host)
})
