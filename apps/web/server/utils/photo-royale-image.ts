import type { IncomingMessage } from 'node:http'
import sharp from 'sharp'
import { sniffImageType } from './fetch-image'
import { MAX_MEDIA_BYTES } from './media-repo'
import { PhotoError } from './photo-royale-game'

export async function normalizeRoyaleImage(data: Buffer, mime: string) {
  if (data.length > MAX_MEDIA_BYTES) throw new PhotoError(413, 'Das Bild darf höchstens 5 MB groß sein.')
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime) || sniffImageType(data) !== mime) {
    throw new PhotoError(415, 'Bitte ein gültiges JPEG-, PNG- oder WebP-Bild einreichen.')
  }
  try {
    // Decode the pixels and encode a fresh image. Sharp strips metadata by
    // default. autoOrient applies EXIF orientation before it is stripped.
    return await sharp(data, { limitInputPixels: 40_000_000, failOn: 'warning' })
      .autoOrient().resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#15151b' }).jpeg({ quality: 87, mozjpeg: true }).toBuffer()
  } catch {
    throw new PhotoError(415, 'Das Bild konnte nicht vollständig gelesen werden. Bitte eine andere Datei wählen.')
  }
}

export function readRoyaleUpload(req: IncomingMessage, max: number, message = 'Das Bild darf höchstens 5 MB groß sein.'): Promise<Buffer> {
  const tooLarge = () => new PhotoError(413, message)
  if (Number(req.headers['content-length']) > max) {
    req.resume()
    return Promise.reject(tooLarge())
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    const cleanup = () => {
      req.off('data', onData).off('end', onEnd).off('aborted', onAbort).off('error', onAbort)
    }
    function onData(chunk: Buffer) {
      size += chunk.length
      if (size <= max) { chunks.push(chunk); return }
      cleanup()
      req.once('error', () => {})
      req.resume()
      reject(tooLarge())
    }
    function onEnd() { cleanup(); resolve(Buffer.concat(chunks)) }
    function onAbort() { cleanup(); reject(new PhotoError(400, 'Der Upload wurde abgebrochen.')) }
    req.on('data', onData).on('end', onEnd).on('aborted', onAbort).on('error', onAbort)
  })
}
