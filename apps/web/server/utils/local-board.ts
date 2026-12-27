import type { H3Event } from 'h3'

export const localBoardId = 'local-board'
export const localBoardOwner = 'local-board-owner'

export function isLocalBoardRequest(event: H3Event) {
  if (!import.meta.dev && process.env.DOOT_LOCAL_BOARD !== '1') return false
  const forwardedFor = getHeader(event, 'x-forwarded-for')
  // Nuxt's dev worker receives the loopback address from its HTTP parent.
  const address = event.node.req.socket.remoteAddress ?? (import.meta.dev ? forwardedFor : undefined)
  const host = getHeader(event, 'host') ?? ''
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address ?? '')
    || !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)
    || getHeader(event, 'forwarded')) return false
  const forwardedHost = getHeader(event, 'x-forwarded-host')
  if ((forwardedFor && !forwardedFor.split(',').every(ip => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip.trim())))
    || (forwardedHost && forwardedHost !== host)) return false
  const origin = getHeader(event, 'origin')
  return (!origin || origin === `http://${host}` || origin === `https://${host}`)
    && getHeader(event, 'sec-fetch-site') !== 'cross-site'
}

export function requireLocalBoard(event: H3Event) {
  if (!isLocalBoardRequest(event)) throw createError({ statusCode: 404 })
  setHeader(event, 'Cache-Control', 'private, no-store')
  return localBoardOwner
}
