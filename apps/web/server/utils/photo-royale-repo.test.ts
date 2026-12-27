import { createClient } from '@libsql/client'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { defaultPhotoRoyale } from '@doot-games/sdk'
import { normalizeRoyaleImage } from './photo-royale-image'
import { PhotoRoyaleRepo, photoCredentialDigest } from './photo-royale-repo'

const run = 'a'.repeat(32)
const host = '0'.repeat(64)
const keys = ['1'.repeat(64), '2'.repeat(64), '3'.repeat(64)]
const players = keys.map((_, i) => ({ id: 'pid-' + i, name: 'Spieler ' + i }))
const clients = new Set<ReturnType<typeof createClient>>()

afterEach(() => {
  for (const client of clients) client.close()
  clients.clear()
})
async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), 'doot-royale-'))
  const url = 'file:' + join(dir, 'test.sqlite').replaceAll('\\', '/')
  let now = 1000
  async function connect() {
    const client = createClient({ url })
    clients.add(client)
    return { client, repo: await new PhotoRoyaleRepo(client, () => now).init() }
  }
  const { client, repo } = await connect()
  await repo.create(run, 'PLAY', host, defaultPhotoRoyale(), players)
  const allow = (player: string, key: string) => repo.command(run, host, true, { action: 'authorize', player, digest: photoCredentialDigest(key) })
  return { repo, client, allow, connect, setTime: (t: number) => { now = t } }
}

function idFrom(url: string) {
  return new URL(url, 'http://localhost').pathname.split('/').at(-1)!
}

describe('private and recoverable PHOTO ROYALE storage', () => {
  it('lets the presentation read public photos and staged reveals without advancing a phase', async () => {
    const { repo, client, allow, setTime } = await fixture()
    for (const [i, key] of keys.slice(0, 2).entries()) {
      await allow(players[i]!.id, key)
      await repo.upload(run, key, Buffer.from('public when chosen'))
    }
    const image = idFrom((await repo.view(run, keys[0], false)).ownUrl!)
    await expect(repo.media(run, host, true, image, true)).rejects.toMatchObject({ status: 404 })
    const revision = async () => (await client.execute('SELECT revision FROM photo_runs')).rows[0]!.revision
    const before = await revision()
    setTime(1_000 + defaultPhotoRoyale().uploadSeconds * 1_000)
    expect(await repo.presentation(run)).toMatchObject({ stage: 'review', canVote: false })
    expect(await revision()).toBe(before)
    const duel = (await repo.view(run, host, true)).duel!
    const audience = await repo.presentation(run)
    expect(audience).toMatchObject({ stage: 'vote', canVote: false })
    expect(audience).not.toHaveProperty('host')
    expect(audience).not.toHaveProperty('ownUrl')
    expect(audience.duel).not.toHaveProperty('owners')
    expect(audience.duel).not.toHaveProperty('votes')
    expect(await repo.media(run, undefined, false, image, true)).toEqual(Buffer.from('public when chosen'))
    await repo.command(run, host, true, { action: 'vote', match: duel.id, side: 'A' })
    await repo.command(run, host, true, { action: 'close-vote', match: duel.id })
    await repo.command(run, host, true, { action: 'reveal', match: duel.id })
    expect((await repo.presentation(run)).duel).toMatchObject({ votes: [], owners: expect.any(Array) })
    await repo.command(run, host, true, { action: 'skip', match: duel.id })
    expect(await repo.presentation(run)).toMatchObject({ stage: 'final', champion: { name: expect.stringMatching(/^Spieler/) } })
  })

  it('binds secret credentials to the approved roster and stores one replaceable photo per player', async () => {
    const { repo, client, allow, connect } = await fixture()
    await expect(allow('stranger', keys[0]!)).rejects.toMatchObject({ status: 403 })
    await expect(repo.join(run, players[0]!.id, keys[0]!)).rejects.toMatchObject({ status: 403 })
    await Promise.all(players.map((p, i) => allow(p.id, keys[i]!)))
    await expect(repo.join(run, players[0]!.id, photoCredentialDigest(keys[0]!))).rejects.toMatchObject({ status: 403 })
    await Promise.all(players.map((p, i) => repo.join(run, p.id, keys[i]!)))
    await expect(allow(players[0]!.id, '4'.repeat(64))).rejects.toMatchObject({ status: 409 })
    await Promise.all(keys.map((key, i) => repo.upload(run, key, Buffer.from('photo ' + i))))
    const first = (await repo.view(run, keys[0], false)).ownUrl!
    const firstId = idFrom(first)
    await expect(repo.media(run, undefined, false, firstId)).rejects.toMatchObject({ status: 401 })
    await expect(repo.media(run, keys[1], false, firstId)).rejects.toMatchObject({ status: 404 })
    expect(await repo.media(run, keys[0], false, firstId)).toEqual(Buffer.from('photo 0'))
    await repo.upload(run, keys[0], Buffer.from('replacement'))
    expect(await repo.view(run, host, true)).toMatchObject({ host: { entries: [{ excluded: false }, { excluded: false }, { excluded: false }] } })
    expect((await client.execute({ sql: 'SELECT id FROM photo_images WHERE id = ?', args: [firstId] })).rows).toHaveLength(0)
    clients.delete(client)
    client.close()
    const { repo: reopened } = await connect()
    const draft = await reopened.view(run, keys[0], false)
    expect(draft.ownUrl).not.toBe(first)
    expect(await reopened.media(run, keys[0], false, idFrom(draft.ownUrl!))).toEqual(Buffer.from('replacement'))
  })

  it('persists votes across reconnects and cleans photos without erasing the result', async () => {
    const { repo, client, allow, connect, setTime } = await fixture()
    for (const [i, key] of keys.entries()) {
      await allow(players[i]!.id, key)
      await repo.join(run, players[i]!.id, key)
      if (i < 2) await repo.upload(run, key, Buffer.from('test'))
    }
    const command = (action: Parameters<typeof repo.command>[3]) => repo.command(run, host, true, action)
    await command({ action: 'exclude', id: players[1]!.id, excluded: true })
    await command({ action: 'close-upload' })
    await expect(repo.upload(run, keys[1], Buffer.from('late'))).rejects.toMatchObject({ status: 409 })
    expect((await repo.view(run, host, true)).stage).toBe('review')
    await command({ action: 'exclude', id: players[1]!.id, excluded: false })
    expect((await repo.view(run, host, true)).stage).toBe('vote')
    const duel = (await repo.view(run, keys[2], false)).duel!
    expect(await repo.media(run, keys[2], false, idFrom(duel.pictures[0]))).toEqual(Buffer.from('test'))
    const vote = { action: 'vote', side: 'B', match: duel.id } as const
    await Promise.all([repo.command(run, keys[2], false, vote), repo.command(run, keys[2], false, vote)])
    await command({ ...vote, side: 'A' })
    clients.delete(client)
    client.close()
    const { repo: reloaded } = await connect()
    expect(await reloaded.view(run, keys[2], false)).toMatchObject({ choice: 'B' })
    await reloaded.command(run, host, true, { action: 'close-vote', match: duel.id })
    await reloaded.command(run, host, true, { action: 'reveal', match: duel.id })
    await reloaded.command(run, host, true, { action: 'skip', match: duel.id })
    const final = await reloaded.view(run, host, true)
    expect(final.duel?.votes).toHaveLength(2)
    expect(final.duel?.winner).toBe('A')
    await reloaded.command(run, host, true, { action: 'clear-photos' })
    expect(await reloaded.view(run, host, true)).toMatchObject({ cleared: true, champion: { id: final.champion!.id, url: '' } })
    await expect(reloaded.media(run, host, true, idFrom(duel.pictures[0]))).rejects.toMatchObject({ status: 404 })
    setTime(1 + 1000 + 24 * 60 * 60 * 1000)
    await reloaded.sweep()
    await expect(reloaded.view(run, host, true)).rejects.toMatchObject({ status: 404 })
  })
})

describe('PHOTO ROYALE image validation', () => {
  const original = () => sharp({ create: { width: 10, height: 12, channels: 3, background: '#ffb005' } })
  it.each(['jpeg', 'png', 'webp'] as const)('decodes %s and stores metadata-free JPEG', async format => {
    const data = await original().toFormat(format).withMetadata({ orientation: 6 }).toBuffer()
    const normalized = await normalizeRoyaleImage(data, 'image/' + format)
    const info = await sharp(normalized).metadata()
    expect(info.format).toBe('jpeg')
    expect(info.exif).toBeUndefined()
    expect(info.icc).toBeUndefined()
    expect(info.orientation).toBeUndefined()
  })
  it('accepts a decodable JPEG with trailing bytes after its end marker', async () => {
    const jpeg = await original().jpeg().toBuffer()
    const normalized = await normalizeRoyaleImage(Buffer.concat([jpeg, Buffer.alloc(8)]), 'image/jpeg')
    expect((await sharp(normalized).metadata()).format).toBe('jpeg')
  })
  it('rejects mismatched, truncated, and excessive payloads', async () => {
    const data = await original().jpeg().toBuffer()
    await expect(normalizeRoyaleImage(data, 'image/png')).rejects.toMatchObject({ status: 415 })
    await expect(normalizeRoyaleImage(data.subarray(0, 40), 'image/jpeg')).rejects.toMatchObject({ status: 415 })
    await expect(normalizeRoyaleImage(Buffer.alloc(5 * 1024 * 1024 + 1), 'image/jpeg')).rejects.toMatchObject({ status: 413 })
  })
})
