import type { RoomRuntime } from '@doot-games/engine'
import type { PhotoRoyaleView } from '@doot-games/sdk'
import { photoSecret } from '@doot-games/games'

interface PhotoBot {
  poll: () => Promise<void>
  action: () => { key: string; remaining?: number; perform: () => Promise<boolean> } | undefined
  close: () => void
}

export function photoBot(runtime: RoomRuntime, run: string, round: number, number: number, random: () => number): PhotoBot {
  const base = `session-runs/${run}/photo-royale/${round}`
  const player = runtime.getSnapshot().me.id
  const secret = photoSecret(`doot-photo-royale-bot:${run}:${round}:${player}`)
  const abort = new AbortController()
  let id = '', digest = '', joined = false, polling = false, nextPoll = 0
  let view: PhotoRoyaleView | undefined
  let displayedAt = 0
  const off = runtime.onExtra(base, value => {
    const signal = value as { id?: string } | null
    if (signal && typeof signal.id === 'string' && /^[a-f0-9]{32}$/.test(signal.id)) id = signal.id
  })

  async function request<T>(data?: object | Blob): Promise<T | undefined> {
    const blob = data instanceof Blob
    const headers: Record<string, string> = { Authorization: `Bearer ${secret}` }
    if (data) headers['Content-Type'] = blob ? data.type : 'application/json'
    const response = await fetch(`/api/photo-royale/${id}${blob ? '/upload' : ''}`, {
      credentials: 'omit', signal: abort.signal, headers,
      ...(data ? { method: 'POST', body: blob ? data : JSON.stringify(data) } : {}),
    })
    return response.ok ? response.json() as Promise<T> : undefined
  }
  async function poll() {
    if (!id || polling || Date.now() < nextPoll || abort.signal.aborted) return
    polling = true
    nextPoll = Date.now() + 1000
    try {
      if (!joined) {
        digest ||= (await request<{ digest: string }>({ action: 'prepare', secret }))?.digest ?? ''
        if (!digest || abort.signal.aborted) return
        runtime.publishExtra(`${base}/join/${player}`, { run: id, digest })
        view = await request<PhotoRoyaleView>({ action: 'join', player, secret })
        joined = !!view
      } else view = await request<PhotoRoyaleView>()
      displayedAt = Date.now()
    } finally { polling = false }
  }
  function action() {
    if (!view) return
    const remaining = view.deadline === undefined ? undefined : view.deadline - view.serverNow - (Date.now() - displayedAt)
    if (remaining !== undefined && remaining <= 0) return
    if (view.stage === 'upload' && !view.ownUrl) {
      return { key: 'photo:upload', remaining, perform: async () => {
        const image = await renderBotPhoto(number)
        if (!image || abort.signal.aborted) return false
        return !!await request<PhotoRoyaleView>(image)
      } }
    }
    const match = view.duel?.id
    if (view.stage === 'vote' && view.canVote && match) {
      return { key: `photo:vote:${match}`, remaining, perform: async () =>
        !!await request<PhotoRoyaleView>({ action: 'vote', match, side: random() < .5 ? 'A' : 'B' }) }
    }
  }
  return { poll, action, close: () => { abort.abort(); off() } }
}

function renderBotPhoto(number: number): Promise<Blob | null> {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 320
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.resolve(null)
  const hue = number * 137 % 360
  ctx.fillStyle = `hsl(${hue} 54% 26%)`
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = `hsl(${hue} 73% 65%)`
  ctx.beginPath()
  ctx.arc(240, 160, 115, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = '#111'
  ctx.font = 'bold 52px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`BOT ${String(number).padStart(2, '0')}`, 240, 160)
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
}
