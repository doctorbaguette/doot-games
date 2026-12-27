import { MAX_MEDIA_BYTES, saveMedia } from '../../utils/media-repo'

export default defineEventHandler(async event => {
  const owner = getQuery(event).localBoard === '1' ? requireLocalBoard(event) : (await requireUser(event)).id
  const contentType = getHeader(event, 'content-type')?.toLowerCase() ?? ''
  if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(contentType)) throw createError({ statusCode: 415, statusMessage: 'Nur PNG, JPEG, GIF oder WebP sind erlaubt.' })
  const tooLarge = () => {
    // An early response must not reuse a connection with an unread upload body.
    setHeader(event, 'Connection', 'close')
    event.node.req.once('error', () => { /* A client may cancel the remaining body. */ })
    event.node.req.resume()
    return createError({ statusCode: 413, message: 'Maximal 5 MB pro Bild.' })
  }
  if (Number(getHeader(event, 'content-length')) > MAX_MEDIA_BYTES) throw tooLarge()
  // Cap while reading, including chunked requests without Content-Length.
  const data = await new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = []; let size = 0
    const request = event.node.req
    const cleanup = () => { request.off('data', onData); request.off('end', onEnd); request.off('error', onError); request.off('aborted', onAborted) }
    const onError = (error: Error) => { cleanup(); reject(error) }
    const onAborted = () => onError(createError({ statusCode: 400, message: 'Upload abgebrochen.' }))
    const onEnd = () => { cleanup(); resolve(Buffer.concat(chunks)) }
    const onData = (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_MEDIA_BYTES) { cleanup(); reject(tooLarge()); return }
      chunks.push(chunk)
    }
    request.on('data', onData); request.once('end', onEnd); request.once('error', onError); request.once('aborted', onAborted)
  })
  let name = 'Bild'
  try { name = decodeURIComponent(getHeader(event, 'x-file-name') ?? 'Bild') } catch { /* Untrusted filename is only a display label. */ }
  try { return await saveMedia(owner, name, contentType, data, getQuery(event).reuse === '1') }
  catch (error) {
    const details = error as { statusCode?: number; message?: string }
    if (details.statusCode) throw createError({ statusCode: details.statusCode, message: details.message })
    throw error
  }
})
