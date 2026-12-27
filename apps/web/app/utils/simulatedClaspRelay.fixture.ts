import { createRequire } from 'node:module'
import type { BrowserContext, WebSocketRoute } from 'playwright'

// Exercise the real CLASP client without depending on the public relay.
export function simulatedClaspRelay() {
  const require = createRequire(new URL('../../../../packages/engine/package.json', import.meta.url))
  const { encode, decode } = require('@clasp-to/core') as typeof import('../../../../packages/engine/node_modules/@clasp-to/core')
  type Message = ReturnType<typeof decode>
  type Param = Extract<Message, { type: 'SNAPSHOT' }>['params'][number]
  const params = new Map<string, Param>()
  const clients = new Map<WebSocketRoute, Map<number, string>>()
  const matches = (pattern: string, address: string) => {
    const parts = pattern.split('/')
    const target = address.split('/')
    return parts.every((part, index) => part === '**' || part === '*' && index < target.length || part === target[index])
      && (parts.length === target.length || parts.at(-1) === '**')
  }
  const route = (socket: WebSocketRoute) => {
    const subs = new Map<number, string>()
    clients.set(socket, subs)
    socket.onClose(() => { clients.delete(socket) })
    const send = (target: WebSocketRoute, message: Message) => target.send(Buffer.from(encode(message)))
    socket.onMessage(raw => {
      if (typeof raw === 'string') return
      const message = decode(raw)
      if (message.type === 'HELLO') {
        send(socket, { type: 'WELCOME', version: message.version, session: crypto.randomUUID(), name: 'local test', features: [], time: Date.now() * 1000 })
      } else if (message.type === 'GET') {
        send(socket, { type: 'SNAPSHOT', params: [params.get(message.address) ?? { address: message.address, value: null, revision: 0 }] })
      } else if (message.type === 'SUBSCRIBE') {
        subs.set(message.id, message.pattern)
        send(socket, { type: 'SNAPSHOT', params: [...params.values()].filter(param => matches(message.pattern, param.address)) })
      } else if (message.type === 'UNSUBSCRIBE') {
        subs.delete(message.id)
      } else if (message.type === 'SET' || message.type === 'PUBLISH') {
        if (message.type === 'SET') params.set(message.address, { address: message.address, value: message.value, revision: (params.get(message.address)?.revision ?? 0) + 1 })
        for (const [target, patterns] of clients) {
          if ([...patterns.values()].some(pattern => matches(pattern, message.address))) send(target, message)
        }
      } else if (message.type === 'PING') {
        send(socket, { type: 'PONG' })
      }
    })
  }
  return (context: BrowserContext) => context.routeWebSocket(/^wss?:\/\/relay\.clasp\.to(?:[/:]|$)/, route)
}

