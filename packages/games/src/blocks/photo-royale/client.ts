import { computed, onMounted, onUnmounted, ref, type Ref } from 'vue'
import type { PhotoAction, PhotoRoyaleView } from '@doot-games/sdk'

export function photoRandom(bytes: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), byte => byte.toString(16).padStart(2, '0')).join('')
}
export function photoSecret(key: string) {
  const prior = sessionStorage.getItem(key)
  if (prior) return prior
  const created = photoRandom(32)
  sessionStorage.setItem(key, created)
  return created
}

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}
export async function requestPhoto<T = PhotoRoyaleView>(url: string, command?: object, anonymous = false) {
  const options = command ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command) } : {}
  const response = await fetch(url, { ...options, cache: 'no-store', credentials: anonymous ? 'omit' : 'same-origin' })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(response.status, data?.message || 'PHOTO ROYALE ist gerade nicht erreichbar.')
  return data as T
}

export function usePhotoRoyale(run: Ref<string>, host: boolean, presentation = false) {
  const view = ref<PhotoRoyaleView>()
  const actionError = ref('')
  const connectionError = ref('')
  const error = computed(() => actionError.value || connectionError.value)
  const outside = ref(false)
  const busy = ref(false)
  const progress = ref<number>()
  const now = ref(Date.now())
  const endpoint = computed(() => `/api/photo-royale/${run.value}${presentation ? '?presentation=1' : host ? '?host=1' : ''}`)
  let elapsed = 0
  let nextPoll = 0
  let activeRequest = false
  let version = 0
  let stopped = false
  let timer: ReturnType<typeof setInterval>
  let uploadRequest: XMLHttpRequest | undefined

  function accept(data: PhotoRoyaleView) {
    elapsed = data.serverNow - Date.now()
    now.value = data.serverNow
    view.value = data
    connectionError.value = ''
    outside.value = false
  }
  async function poll() {
    if (!run.value || activeRequest || busy.value || outside.value) return
    const revision = version
    const url = endpoint.value
    activeRequest = true
    try {
      const data = await requestPhoto(url, undefined, presentation)
      if (!stopped && revision === version && url === endpoint.value) accept(data)
    } catch (reason) {
      if (stopped || revision !== version || url !== endpoint.value) return
      if (!host && reason instanceof ApiError && [401, 403].includes(reason.status)) {
        outside.value = true
        view.value = undefined
      } else {
        connectionError.value = reason instanceof Error ? reason.message : 'Verbindung unterbrochen.'
      }
    } finally { activeRequest = false }
  }
  async function mutate(fn: () => Promise<PhotoRoyaleView>, enrolling = false) {
    if (presentation || busy.value || !run.value) return false
    const revision = ++version
    const url = endpoint.value
    busy.value = true
    actionError.value = ''
    try {
      const data = await fn()
      if (stopped || revision !== version || url !== endpoint.value) return false
      accept(data)
      return true
    } catch (reason) {
      if (!stopped && !(enrolling && reason instanceof ApiError && [401, 403].includes(reason.status))) actionError.value = reason instanceof Error ? reason.message : 'Aktion fehlgeschlagen.'
      return false
    } finally { busy.value = false }
  }
  const action = (command: PhotoAction | { action: 'create' | 'join'; [key: string]: unknown }) =>
    mutate(() => requestPhoto(endpoint.value, command))
  function join(player: string, secret: string) {
    return mutate(() => requestPhoto(endpoint.value, { action: 'join', player, secret }), true)
  }
  const upload = (photo: Blob) => mutate(() => new Promise<PhotoRoyaleView>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    uploadRequest = xhr
    xhr.open('POST', `/api/photo-royale/${run.value}/upload`)
    xhr.setRequestHeader('Content-Type', photo.type)
    xhr.responseType = 'json'
    xhr.timeout = 45_000
    progress.value = 0
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) progress.value = Math.round(event.loaded / event.total * 100)
    }
    const fail = () => reject(new Error('Der Upload wurde unterbrochen. Bitte versuche es erneut.'))
    xhr.onerror = fail
    xhr.ontimeout = fail
    xhr.onabort = fail
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response) resolve(xhr.response)
      else reject(new Error(xhr.response?.message || 'Das Bild konnte nicht eingereicht werden.'))
    }
    xhr.onloadend = () => { progress.value = undefined; uploadRequest = undefined }
    xhr.send(photo)
  }))
  const remaining = computed(() => Math.max(0, Math.ceil(((view.value?.deadline ?? now.value) - now.value) / 1000)))

  onMounted(() => {
    timer = setInterval(() => {
      now.value = Date.now() + elapsed
      if (Date.now() < nextPoll) return
      nextPoll = Date.now() + (view.value?.stage === 'revealing' || view.value?.stage === 'locked' ? 250 : 1000)
      void poll()
    }, 200)
  })
  onUnmounted(() => { stopped = true; clearInterval(timer); uploadRequest?.abort() })
  return { view, error, outside, busy, progress, remaining, now, action, join, upload }
}
