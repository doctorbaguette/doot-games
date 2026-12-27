import type { H3Event } from 'h3'
import { readRoyaleUpload } from './photo-royale-image'
import { PhotoError } from './photo-royale-game'
import { photoIdPattern } from './photo-royale-repo'

export function photoRoute<T>(handler: (event: H3Event) => Promise<T>) {
  return defineEventHandler(async event => {
    setHeader(event, 'Cache-Control', 'private, no-store')
    setHeader(event, 'Cross-Origin-Resource-Policy', 'same-origin')
    try {
      return await handler(event)
    } catch (error) {
      if (error instanceof PhotoError) {
        if (error.status === 413) setHeader(event, 'Connection', 'close')
        throw createError({ statusCode: error.status, message: error.message })
      }
      throw error
    }
  })
}

export function photoContext(event: H3Event) {
  const id = getRouterParam(event, 'id')
  if (!id || !photoIdPattern.test(id)) throw new PhotoError(404, 'Unbekannte PHOTO-ROYALE-Runde.')
  const host = getQuery(event).host === '1'
  // Same-origin dev bots share a browser cookie jar. A bearer uses the same
  // per-player authority without replacing a real player's session cookie.
  const bearer = import.meta.dev && !host ? /^Bearer ([a-f0-9]{64})$/.exec(getHeader(event, 'authorization') ?? '')?.[1] : undefined
  return { id, host, secret: bearer ?? getCookie(event, photoCookieName(id, host)) }
}

function photoCookieName(id: string, host: boolean) {
  return `doot_pr_${host ? 'h' : 'p'}_${id}`
}

export function setPhotoCookie(event: H3Event, id: string, host: boolean, secret: string) {
  setCookie(event, photoCookieName(id, host), secret, {
    path: `/api/photo-royale/${id}`, httpOnly: true, sameSite: 'strict',
    secure: getRequestProtocol(event, { xForwardedProto: true }) === 'https',
    maxAge: 24 * 60 * 60,
  })
}

export async function readPhotoJson(event: H3Event) {
  if (getHeader(event, 'content-type')?.split(';')[0] !== 'application/json') {
    throw new PhotoError(415, 'Bitte JSON senden.')
  }
  const data = await readRoyaleUpload(event.node.req, 48_000, 'Die Spielanfrage ist zu groß.')
  try { return JSON.parse(data.toString('utf8')) as unknown } catch { throw new PhotoError(400, 'Ungültige Spielanfrage.') }
}
