import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { createClient, type Client, type InStatement, type Row } from '@libsql/client'
import type { PhotoAction, PhotoRoyaleConfig } from '@doot-games/sdk'
import { applyPhotoAction, autoStartPhoto, canAutoStartPhoto, canReadPhoto, newPhotoGame, PhotoError, photoStage, photoView, type PhotoActor, type PhotoGame } from './photo-royale-game'

const TTL_MS = 24 * 60 * 60 * 1000
export const photoIdPattern = /^[a-f0-9]{32}$/
export const photoSecretPattern = /^[a-f0-9]{64}$/
export const photoCredentialDigest = (value: string) => createHash('sha256').update(value).digest('hex')
const equals = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const imageId = () => randomUUID().replace(/-/g, '')

interface RecordState {
  id: string
  host: string
  revision: number
  game: PhotoGame
}

export class PhotoRoyaleRepo {
  constructor(private db: Client, private clock = Date.now) {}

  async init() {
    await this.db.execute('PRAGMA secure_delete = ON')
    await this.db.batch([
      'CREATE TABLE IF NOT EXISTS photo_runs (id TEXT PRIMARY KEY, room TEXT NOT NULL, host_hash TEXT NOT NULL, expires INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS photo_images (id TEXT PRIMARY KEY, run_id TEXT NOT NULL, body BLOB NOT NULL)',
      'CREATE INDEX IF NOT EXISTS photo_images_run ON photo_images(run_id)',
    ], 'write')
    return this
  }

  private read(row: Row): RecordState {
    return { id: String(row.id), host: String(row.host_hash), revision: Number(row.revision), game: JSON.parse(String(row.state)) as PhotoGame }
  }

  private async get(id: string) {
    const row = (await this.db.execute({ sql: 'SELECT * FROM photo_runs WHERE id = ? AND expires > ?', args: [id, this.clock()] })).rows[0]
    if (!row) throw new PhotoError(404, 'Diese PHOTO-ROYALE-Runde ist nicht mehr verfügbar.')
    return this.read(row)
  }

  async create(id: string, room: string, secret: string, config: PhotoRoyaleConfig, players: Array<{ id: string; name: string }>) {
    const now = this.clock()
    const game = newPhotoGame(config, now)
    applyPhotoAction(game, 'host', { action: 'roster', players }, now)
    await this.db.execute({
      sql: 'INSERT INTO photo_runs (id, room, host_hash, expires, state) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING',
      args: [id, room, photoCredentialDigest(secret), now + TTL_MS, JSON.stringify(game)],
    })
    const record = await this.get(id)
    this.actor(record, secret, true)
  }

  private actor(record: RecordState, secret: string | undefined, host: boolean): PhotoActor {
    if (!secret || !photoSecretPattern.test(secret)) throw new PhotoError(401, 'Bitte zuerst für PHOTO ROYALE anmelden.')
    const key = photoCredentialDigest(secret)
    if (host && equals(record.host, key)) return 'host'
    const player = !host && record.game.players.find(p => p.credential && equals(p.credential, key))
    if (player) return player
    throw new PhotoError(403, 'Dieser Zugriff gehört nicht zu dieser Runde.')
  }

  private async update(id: string, edit: (record: RecordState, now: number) => { before?: InStatement[]; after?: InStatement[] } | void) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const record = await this.get(id)
      const now = this.clock()
      const queries = edit(record, now)
      const before = queries?.before ?? []
      const result = await this.db.batch([...before, {
        sql: 'UPDATE photo_runs SET state = ?, revision = revision + 1 WHERE id = ? AND revision = ? AND expires > ?',
        args: [JSON.stringify(record.game), id, record.revision, now],
      }, ...(queries?.after ?? [])], 'write')
      if (result[before.length]?.rowsAffected === 1) return
    }
    throw new PhotoError(409, 'Gerade werden viele Änderungen gespeichert. Bitte erneut versuchen.')
  }

  async join(id: string, pid: string, secret: string) {
    const record = await this.get(id)
    const actor = this.actor(record, secret, false)
    if (actor === 'host' || actor.id !== pid) throw new PhotoError(403, 'Dieser Zugang gehört einem anderen Spieler.')
  }

  async view(id: string, credential: string | undefined, host: boolean) {
    let record = await this.get(id)
    this.actor(record, credential, host)
    if (canAutoStartPhoto(record.game, this.clock())) {
      await this.update(id, ({ game }, now) => autoStartPhoto(game, now))
      record = await this.get(id)
    }
    const actor = this.actor(record, credential, host)
    return photoView(record.game, actor, this.clock(), image => `/api/photo-royale/${id}/photos/${image}${host ? '?host=1' : ''}`)
  }

  async presentation(id: string) {
    const { game } = await this.get(id)
    return photoView(game, null, this.clock(), image => `/api/photo-royale/${id}/photos/${image}?presentation=1`)
  }

  async command(id: string, credential: string | undefined, host: boolean, command: PhotoAction) {
    await this.update(id, (record, now) => {
      const actor = this.actor(record, credential, host)
      applyPhotoAction(record.game, actor, command, now)
      if (command.action === 'clear-photos') return { after: [{ sql: 'DELETE FROM photo_images WHERE run_id = ? AND changes() = 1', args: [id] }] }
    })
  }

  async authorizeUpload(id: string, secret: string | undefined) {
    const record = await this.get(id)
    const actor = this.actor(record, secret, false)
    if (actor === 'host' || photoStage(record.game, this.clock()) !== 'upload') throw new PhotoError(409, 'Die Uploadphase ist bereits beendet.')
  }

  async upload(id: string, secret: string | undefined, data: Buffer) {
    const image = imageId()
    await this.update(id, (record, now) => {
      const actor = this.actor(record, secret, false)
      if (actor === 'host' || photoStage(record.game, now) !== 'upload') throw new PhotoError(409, 'Die Uploadphase ist bereits beendet.')
      const previous = actor.entry?.image
      actor.entry = { image, excluded: actor.entry?.excluded ?? false }
      return {
        before: [{
          sql: 'INSERT INTO photo_images (id, run_id, body) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM photo_runs WHERE id = ? AND revision = ? AND expires > ?)',
          args: [image, id, data, id, record.revision, now],
        }],
        after: previous ? [{ sql: 'DELETE FROM photo_images WHERE id = ? AND run_id = ? AND changes() = 1', args: [previous, id] }] : [],
      }
    })
  }

  async media(id: string, credential: string | undefined, host: boolean, image: string, presentation = false) {
    const record = await this.get(id)
    if (!canReadPhoto(record.game, presentation ? null : this.actor(record, credential, host), image)) throw new PhotoError(404, 'Dieses Foto ist nicht verfügbar.')
    const row = (await this.db.execute({ sql: 'SELECT body FROM photo_images WHERE id = ? AND run_id = ?', args: [image, id] })).rows[0]
    if (!row?.body || !(row.body instanceof ArrayBuffer)) throw new PhotoError(404, 'Dieses Foto ist nicht verfügbar.')
    return Buffer.from(row.body)
  }

  async sweep() {
    const now = this.clock()
    await this.db.batch([
      { sql: 'DELETE FROM photo_images WHERE run_id IN (SELECT id FROM photo_runs WHERE expires <= ?)', args: [now] },
      { sql: 'DELETE FROM photo_runs WHERE expires <= ?', args: [now] },
    ], 'write')
  }
}

let repo: Promise<PhotoRoyaleRepo> | undefined
export function photoRoyaleRepo() {
  repo ??= (async () => {
    const file = resolve(process.env.DOOT_PHOTO_ROYALE_DB || '.data/photo-royale.sqlite')
    await mkdir(dirname(file), { recursive: true })
    const db = createClient({ url: 'file:' + file.replaceAll('\\', '/') })
    try { return await new PhotoRoyaleRepo(db).init() } catch (error) { db.close(); throw error }
  })().catch(error => { repo = undefined; throw error })
  return repo
}
