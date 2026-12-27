import type { RelayCallback, RelayClient, RelayValue } from '@doot-games/engine'

/** In-process relay for previews and integration tests. Each client owns its subscriptions. */
export function localPreviewRelay() {
  const values = new Map<string, RelayValue>()
  const listeners = new Set<{ pattern: string; callback: RelayCallback }>()
  const matches = (pattern: string, key: string) => {
    const parts = pattern.split('/')
    const keys = key.split('/')
    return parts.length === keys.length && parts.every((part, index) => part === '*' || part === keys[index])
  }
  function publish(key: string, value: RelayValue, retain: boolean) {
    if (retain) values.set(key, value)
    for (const { pattern, callback } of [...listeners]) {
      if (matches(pattern, key)) callback(value, key)
    }
  }
  return (): RelayClient => {
    let connected = false
    const callbacks: (() => void)[] = []
    const cleanups = new Set<() => void>()
    const relay: RelayClient = {
      get connected() { return connected },
      async connect() {
        connected = true
        for (const callback of callbacks) callback()
      },
      on(pattern, callback) {
        const listener = { pattern, callback }
        listeners.add(listener)
        const off = () => { listeners.delete(listener); cleanups.delete(off) }
        cleanups.add(off)
        for (const [key, value] of [...values]) {
          if (matches(pattern, key)) callback(value, key)
        }
        return off
      },
      set: (key, value) => publish(key, value, true),
      emit: (key, value = 1) => publish(key, value, false),
      cached: key => values.get(key),
      async get(key) { return values.get(key) as RelayValue },
      onConnect(callback) { callbacks.push(callback) },
      onDisconnect() {},
      onReconnect() {},
      onError() {},
      close() {
        connected = false
        for (const cleanup of cleanups) cleanup()
      },
    }
    return relay
  }
}
