import { legacyBirthdayBoard } from '../../app/utils/legacyBirthdayBoard.fixture'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createClient, type Client } from '@libsql/client'
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defaultBoardBrains, defaultBoardDraw } from '@doot-games/sdk'
import { boardMediaUrls, listMedia, MAX_MEDIA_BYTES, readMedia, saveMedia, validateMedia } from './media-repo'
import { createPlaylist, getPlaylist, playlistInputSchema } from './playlists-repo'

const database = vi.hoisted(() => ({ current: null as LibSQLDatabase | null }))
vi.mock('./db', async original => ({ ...await original<typeof import('./db')>(), useDb: async () => database.current! }))
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aU1EAAAAASUVORK5CYII=', 'base64')
let client: Client, url: string
beforeAll(async () => {
  const dir = await mkdtemp(join(tmpdir(), 'doot-local-media-'))
  url = `file:${join(dir, 'media.sqlite').replace(/\\/g, '/')}`
  client = createClient({ url }); database.current = drizzle(client)
  await client.execute(`CREATE TABLE media_assets (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, read_token TEXT NOT NULL, name TEXT NOT NULL, content_type TEXT NOT NULL, byte_size INTEGER NOT NULL, data BLOB NOT NULL, created_at INTEGER NOT NULL)`)
  await client.execute(`CREATE TABLE playlists (id TEXT PRIMARY KEY, owner_id TEXT, name TEXT NOT NULL, description TEXT, games TEXT NOT NULL, board_config TEXT, visibility TEXT NOT NULL, remixable INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`)
})
afterAll(() => { client?.close(); database.current = null })

describe('private local media and board contents', () => {
  it('checks actual raster signatures, MIME, size and pixel limits', () => {
    expect(validateMedia(png, 'image/png')).toBe('image/png')
    for (const [data, type] of [[Buffer.from('<svg onload="alert(1)"/>'), 'image/png'], [png, 'image/jpeg'], [png, 'image/svg+xml'], [Buffer.alloc(MAX_MEDIA_BYTES + 1), 'image/png']] as const) expect(() => validateMedia(data, type)).toThrow()
    const huge = Buffer.from(png); huge.writeUInt32BE(20000, 16)
    expect(() => validateMedia(huge, 'image/png')).toThrow(/groß/)
    expect(() => validateMedia(png.subarray(0, 20), 'image/png')).toThrow()
    const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')
    expect(validateMedia(gif, 'image/gif')).toBe('image/gif')
    expect(() => validateMedia(Buffer.from([0xff, 0xd8, 0xff, ...Array(30).fill(0)]), 'image/jpeg')).toThrow()
    expect(() => validateMedia(Buffer.from('RIFF0000WEBP' + 'x'.repeat(30)), 'image/webp')).toThrow()
  })
  it('persists bytes and both content types with reusable references across a database reopen', async () => {
    const { id } = await saveMedia('owner', 'Mein Bild.png', 'image/png', png)
    const board = legacyBirthdayBoard()
    board.categories[0]!.cells[0]!.target.brains = { ...defaultBoardBrains(), prompt: 'Eigene Frage?', correct: 3, explanation: 'Eine private Erklärung.', imageId: id }
    board.categories[1]!.cells[0]!.target.draw = { ...defaultBoardDraw(), prompt: 'Zeichne unseren Hund.', timer: 45, imageId: id }
    const saved = await createPlaylist(playlistInputSchema.parse({ name: board.title, board }), 'owner')
    const urls = await boardMediaUrls(board, 'owner')
    expect(Object.keys(urls)).toEqual([id])
    const key = new URL(urls[id]!, 'http://localhost').searchParams.get('key')!
    expect((await readMedia(id, 'owner'))!.data).toEqual(png)
    expect(await readMedia(id, 'stranger')).toBeNull()
    expect(await readMedia(id, null)).toBeNull()
    expect(await readMedia(id, null, 'a'.repeat(64))).toBeNull()
    expect(await readMedia(id, null, key.slice(1))).toBeNull()
    expect((await readMedia(id, null, key))!.data).toEqual(png)
    expect(await listMedia('stranger')).toEqual([])
    await expect(boardMediaUrls(board, 'stranger')).rejects.toThrow(/Mediathek/)
    await expect(createPlaylist(playlistInputSchema.parse({ name: board.title, board }), 'stranger')).rejects.toThrow(/Mediathek/)
    client.close(); client = createClient({ url }); database.current = drizzle(client)
    const restored = await getPlaylist(saved.id, 'owner')
    expect(restored!.board).toEqual(board)
    expect(restored!.mediaUrls).toEqual(urls)
    expect((await readMedia(id, null, key))!.data).toEqual(png)
    expect((await listMedia('owner')).find(m => m.id === id)?.name).toBe('Mein Bild.png')
    expect(await getPlaylist(saved.id, null)).toBeNull()
  })
  it('reuses a library entry across parallel uploads and keeps accounts isolated', async () => {
    const [first, second] = await Promise.all([
      saveMedia('dedupe', 'Erstes Bild.png', 'image/png', png, true),
      saveMedia('dedupe', 'Zweites Bild.png', 'image/png', png, true),
    ])
    expect(second.id).toBe(first.id)
    expect(await saveMedia('dedupe', 'Drittes Bild.png', 'image/png', png, true)).toEqual(first)
    expect((await listMedia('dedupe')).map(item => item.id)).toEqual([first.id])
    expect((await saveMedia('other', 'Bild.png', 'image/png', png)).id).not.toBe(first.id)
  })
})
