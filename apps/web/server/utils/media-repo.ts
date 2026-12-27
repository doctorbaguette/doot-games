import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { boardMediaIds, type BoardDefinition } from '@doot-games/sdk'
import { mediaAssets, useDb } from './db'
import { sniffImageType } from './fetch-image'

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024
const allowedTypes = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']
function createError(details: { statusCode: number; statusMessage: string }) {
  return Object.assign(new Error(details.statusMessage), details)
}

function dimensions(data: Buffer, type: string): [number, number] {
  const invalid = () => createError({ statusCode: 415, statusMessage: 'Unvollständiger oder ungültiger Bild-Header.' })
  if (type === 'image/png') {
    if (data.length < 45 || !data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) || data.readUInt32BE(8) !== 13 || data.toString('ascii', 12, 16) !== 'IHDR' || data.toString('ascii', data.length - 8, data.length - 4) !== 'IEND') throw invalid()
    return [data.readUInt32BE(16), data.readUInt32BE(20)]
  }
  if (type === 'image/gif') {
    if (data.length < 14 || !['GIF87a', 'GIF89a'].includes(data.toString('ascii', 0, 6)) || data.at(-1) !== 0x3b) throw invalid()
    return [data.readUInt16LE(6), data.readUInt16LE(8)]
  }
  if (type === 'image/jpeg') {
    if (data.length < 24 || data.at(-2) !== 0xff || data.at(-1) !== 0xd9) throw invalid()
    for (let at = 2; at + 4 < data.length;) {
      if (data[at++] !== 0xff) throw invalid()
      while (data[at] === 0xff) at++
      const marker = data[at++]!
      if (marker === 0xda || marker === 0xd9 || at + 2 > data.length) break
      const length = data.readUInt16BE(at)
      if (length < 2 || at + length > data.length) throw invalid()
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        if (length < 8) throw invalid()
        return [data.readUInt16BE(at + 5), data.readUInt16BE(at + 3)]
      }
      at += length
    }
    throw invalid()
  }
  if (data.length < 26 || data.readUInt32LE(4) + 8 !== data.length) throw invalid()
  for (let at = 12; at + 8 <= data.length;) {
    const kind = data.toString('ascii', at, at + 4), size = data.readUInt32LE(at + 4), start = at + 8
    if (start + size > data.length) throw invalid()
    if (kind === 'VP8X' && size >= 10) return [data.readUIntLE(start + 4, 3) + 1, data.readUIntLE(start + 7, 3) + 1]
    if (kind === 'VP8L' && size >= 5 && data[start] === 0x2f) {
      const bits = data.readUInt32LE(start + 1)
      return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]
    }
    if (kind === 'VP8 ' && size >= 10 && data.toString('hex', start + 3, start + 6) === '9d012a') return [data.readUInt16LE(start + 6) & 0x3fff, data.readUInt16LE(start + 8) & 0x3fff]
    at = start + size + (size % 2)
  }
  throw invalid()
}

/** Only raster files; neither a filename nor a browser-supplied MIME is trusted. */
export function validateMedia(data: Buffer, contentType: string): string {
  if (!data.length || data.length > MAX_MEDIA_BYTES) throw createError({ statusCode: 413, statusMessage: 'Bilder dürfen höchstens 5 MB groß sein.' })
  const detected = sniffImageType(data)
  if (!detected || !allowedTypes.includes(contentType) || detected !== contentType) throw createError({ statusCode: 415, statusMessage: 'Bitte ein gültiges PNG-, JPEG-, GIF- oder WebP-Bild auswählen.' })
  // Reject truncated headers and excessive pixel dimensions before browser decode.
  const [width, height] = dimensions(data, detected)
  if (!width || !height || width * height > 40_000_000 || width > 16000 || height > 16000) throw createError({ statusCode: 415, statusMessage: 'Das Bild ist zu groß (maximal 40 Megapixel).' })
  return detected
}

const metadata = { id: mediaAssets.id, name: mediaAssets.name, contentType: mediaAssets.contentType, byteSize: mediaAssets.byteSize, createdAt: mediaAssets.createdAt }
export async function listMedia(ownerId: string) {
  const db = await useDb()
  return db.select(metadata).from(mediaAssets).where(eq(mediaAssets.ownerId, ownerId)).orderBy(desc(mediaAssets.createdAt))
}
export async function saveMedia(ownerId: string, name: string, contentType: string, data: Buffer, reuse = false) {
  validateMedia(data, contentType)
  const db = await useDb()
  let id = `img_${randomUUID().replace(/-/g, '')}`
  if (reuse) {
    // Include old library entries without rewriting their IDs or access keys.
    const [existing] = await db.select({ id: mediaAssets.id }).from(mediaAssets)
      .where(and(eq(mediaAssets.ownerId, ownerId), eq(mediaAssets.byteSize, data.length), eq(mediaAssets.data, data)))
      .limit(1)
    if (existing) return { id: existing.id }
    // The same account and bytes produce the same key during parallel imports.
    const digest = createHash('sha256').update(ownerId).update('\0').update(data).digest('hex')
    id = `img_${digest.slice(0, 32)}`
  }
  await db.insert(mediaAssets).values({ id, ownerId, readToken: randomBytes(32).toString('hex'), name: name.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 160) || 'Bild', contentType, byteSize: data.length, data, createdAt: Date.now() }).onConflictDoNothing()
  return { id }
}
export async function readMedia(id: string, ownerId: string | null, key?: string) {
  if (!/^img_[a-f0-9]{32}$/.test(id)) return null
  const db = await useDb()
  const row = (await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1))[0]
  if (!row) return null
  const shared = !!key && /^[a-f0-9]{64}$/.test(key) && timingSafeEqual(Buffer.from(key), Buffer.from(row.readToken))
  return ownerId === row.ownerId || shared ? row : null
}
/** Called only for the owner. Each show shares the relevant artwork when it
 * displays the character picker or runs the field that references the image. */
export async function boardMediaUrls(board: BoardDefinition, ownerId: string, allowMissing = false): Promise<Record<string, string>> {
  const ids = boardMediaIds(board)
  const uniqueIds = [...new Set(ids)]
  if (!uniqueIds.length) return {}
  const db = await useDb()
  const rows = await db.select({ id: mediaAssets.id, key: mediaAssets.readToken }).from(mediaAssets).where(and(eq(mediaAssets.ownerId, ownerId), inArray(mediaAssets.id, uniqueIds)))
  if (!allowMissing && rows.length !== uniqueIds.length) throw createError({ statusCode: 400, statusMessage: 'Ein Bild fehlt oder gehört nicht zu deiner Mediathek.' })
  return Object.fromEntries(rows.map(row => [row.id, `/api/media/${row.id}/image?key=${row.key}`]))
}
