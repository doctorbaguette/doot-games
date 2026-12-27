import nacl from 'tweetnacl'
import type { LoadedGame, RelayValue } from '@doot-games/engine'
import type { GameComposition } from '@doot-games/sdk'

// CLASP's normal input addresses are subscribable. Only ciphertext travels on
// those addresses; the sender and the host can read the retained answer.
const bytesToString = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const stringToBytes = (value: string) => Uint8Array.from(atob(value), char => char.charCodeAt(0))
const memoryKeys = new Map<string, nacl.BoxKeyPair>()

function keyFor(scope: string, fresh = false) {
  const storageKey = scope
  const cached = fresh ? undefined : memoryKeys.get(storageKey)
  if (cached) return cached
  let pair: nacl.BoxKeyPair | undefined
  try {
    const saved = fresh ? null : sessionStorage.getItem(storageKey)
    if (saved) {
      const bytes = stringToBytes(saved)
      if (bytes.length === nacl.box.secretKeyLength) pair = nacl.box.keyPair.fromSecretKey(bytes)
    }
  } catch { /* Continue in memory when browser storage is unavailable. */ }
  pair ??= nacl.box.keyPair()
  memoryKeys.set(storageKey, pair)
  try { sessionStorage.setItem(storageKey, bytesToString(pair.secretKey)) } catch { /* Optional refresh recovery. */ }
  return pair
}

export interface Address { index: number; player: string }
type Envelope = { key: string; nonce: string; data: string }

function unwrap<T>(hostKey: string, address: Address, value: unknown, secret: Uint8Array, getSender: (envelope: Envelope) => string, read: (value: unknown) => T | undefined) {
  const packet = value as Partial<Envelope> | undefined
  if (!packet || typeof packet.key !== 'string' || packet.key.length !== 44
    || typeof packet.nonce !== 'string' || packet.nonce.length !== 32
    || typeof packet.data !== 'string' || packet.data.length > 10_000) return
  try {
    const sender = stringToBytes(getSender(packet as Envelope))
    const plaintext = nacl.box.open(stringToBytes(packet.data), stringToBytes(packet.nonce), sender, secret)
    if (!plaintext) return
    const payload = JSON.parse(new TextDecoder().decode(plaintext))
    if (payload.player !== address.player || payload.index !== address.index || payload.host !== hostKey) return
    return read(payload.input)
  } catch { return }
}

export function sealPrivateInput(kind: string, hostKey: string | undefined, address: Address, input: unknown): RelayValue | undefined {
  if (!hostKey) return
  const key = keyFor(`doot-${kind}:player:${hostKey}:${address.player}`)
  const nonce = nacl.randomBytes(nacl.box.nonceLength)
  const data = new TextEncoder().encode(JSON.stringify({ ...address, host: hostKey, input }))
  try {
    return { key: bytesToString(key.publicKey), nonce: bytesToString(nonce),
      data: bytesToString(nacl.box(data, nonce, stringToBytes(hostKey), key.secretKey)) }
  } catch { return }
}

export function ownPrivateInput<T>(kind: string, hostKey: string | undefined, address: Address, value: unknown, read: (value: unknown) => T | undefined) {
  if (!hostKey || value === undefined) return
  const key = keyFor(`doot-${kind}:player:${hostKey}:${address.player}`)
  if ((value as Partial<Envelope> | null)?.key !== bytesToString(key.publicKey)) return
  return unwrap(hostKey, address, value, key.secretKey, () => hostKey, read)
}

type AcceptedInput = [index: number, player: string, value: unknown]
const latestAccepted = new Map<string, { hostKey: string; inputs: Map<string, AcceptedInput> }>()

export function protectPrivateInputs<C extends { hostKey?: string }>(
  config: GameComposition, scope: string, owner: string, fresh: boolean,
  kind: string, parseContent: (value: unknown) => C, read: (content: C, value: unknown) => unknown,
):
  Pick<LoadedGame, 'publishConfig' | 'readInput' | 'restoreInputs'> {
  if (!config.rounds.some(round => round.block === kind)) return {}
  const key = keyFor(`doot-${kind}:host:${scope}`, fresh)
  const hostKey = bytesToString(key.publicKey)
  const protectedRounds = new Map<number, C>()
  const rounds = config.rounds.map((round, index) => {
    if (round.block !== kind) return round
    const content = { ...parseContent(round.content), hostKey }
    protectedRounds.set(index, content)
    return { ...round, content }
  })
  const storageKey = `doot-${kind}:accepted:${owner}`
  let cached = latestAccepted.get(storageKey)
  if (cached?.hostKey !== hostKey) {
    cached = { hostKey, inputs: new Map() }
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')
      if (saved?.hostKey === hostKey && Array.isArray(saved.inputs)) {
        for (const [index, player, value] of saved.inputs as AcceptedInput[]) {
          const content = protectedRounds.get(index)
          const input = content && read(content, value)
          if (input && typeof player === 'string') cached.inputs.set(`${index}:${player}`, [index, player, input])
        }
      }
    } catch { /* Retained relay input is never substituted for host-accepted input. */ }
    latestAccepted.set(storageKey, cached)
  }
  const accepted = cached.inputs
  return {
    publishConfig: { ...config, rounds } as unknown as RelayValue,
    readInput: (index, player) => {
      const content = protectedRounds.get(index)
      if (!content) return
      return value => {
        const input = unwrap(hostKey, { index, player }, value, key.secretKey, packet => packet.key, raw => read(content, raw))
        if (!input) return
        accepted.set(`${index}:${player}`, [index, player, input])
        try { sessionStorage.setItem(storageKey, JSON.stringify({ hostKey, inputs: [...accepted.values()] })) } catch { /* Optional refresh recovery. */ }
        return input as RelayValue
      }
    },
    restoreInputs: () => [...accepted.values()] as [number, string, RelayValue][],
  }
}
