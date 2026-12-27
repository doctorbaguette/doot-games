import { readMedia } from '../../../utils/media-repo'
export default defineEventHandler(async event => {
  const user = await optionalUser(event)
  const query = getQuery(event)
  const asset = await readMedia(getRouterParam(event, 'id') ?? '', user?.id ?? null, typeof query.key === 'string' ? query.key : undefined)
    ?? (isLocalBoardRequest(event) ? await readMedia(getRouterParam(event, 'id') ?? '', localBoardOwner) : null)
  if (!asset) throw createError({ statusCode: 404, statusMessage: 'Bild nicht gefunden.' })
  setHeaders(event, { 'Content-Type': asset.contentType, 'Content-Length': asset.byteSize, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Referrer-Policy': 'no-referrer' })
  return asset.data
})
