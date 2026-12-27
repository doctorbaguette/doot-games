<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'
import { BirthdayPlayerIdentity, DButton, prepareGalleryPhoto } from '@doot-games/ui'
import type { PhotoSide } from '@doot-games/sdk'
import { photoSecret, requestPhoto, usePhotoRoyale } from './client'
import type { PhotoRoyaleContent } from './block'
import PhotoRoyaleFrame from './PhotoRoyaleFrame.vue'
import PhotoRoyaleDuel from './PhotoRoyaleDuel.vue'

defineProps<{ content: PhotoRoyaleContent }>()
const room = injectDootRoom()
const run = ref('')
const connection = usePhotoRoyale(run, false)
const { view, outside, busy, error, progress, remaining, now } = connection
const uploadUntil = ref<number | null>(null)
const publicRemaining = computed(() => Math.max(0, Math.ceil(((uploadUntil.value ?? now.value) - now.value) / 1000)))
const channel = `photo-royale/${room.round.value.index}`
let retry: ReturnType<typeof setTimeout> | undefined
const fileError = ref('')
const preparing = ref(false)
const preview = ref('')
let file: Blob | undefined
let closed = false
let unsubscribe: (() => void) | undefined
onMounted(() => {
  unsubscribe = room.onExtra(channel, value => {
    const signal = value as { id?: unknown; uploadUntil?: unknown } | null
    if (typeof signal?.id !== 'string' || !/^[a-f0-9]{32}$/.test(signal.id)) return
    run.value = signal.id
    uploadUntil.value = typeof signal.uploadUntil === 'number' ? signal.uploadUntil : null
  })
})
function clearPreview() {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = ''
  file = undefined
}
onUnmounted(() => { closed = true; clearTimeout(retry); unsubscribe?.(); clearPreview() })

async function join() {
  try {
    const player = room.me.value.id
    const secret = photoSecret(`doot-photo-royale-player:${run.value}:${player}`)
    fileError.value = ''
    const enrollment = run.value
    const { digest } = await requestPhoto<{ digest: string }>(`/api/photo-royale/${enrollment}`, { action: 'prepare', secret })
    async function attempt() {
      if (closed || run.value !== enrollment) return
      room.publishExtra(`${channel}/join/${player}`, { run: enrollment, digest })
      if (!await connection.join(player, secret) && !closed) retry = setTimeout(attempt, 1700)
    }
    await attempt()
  } catch {
    fileError.value = 'Die Verbindung zum Fotospiel wird erneut versucht.'
    if (!closed) retry = setTimeout(join, 1700)
  }
}
watch(outside, needed => { if (needed) void join() })
async function choosePhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const chosen = input.files?.[0]
  if (!chosen || preparing.value || busy.value) return
  preparing.value = true
  fileError.value = ''
  try {
    const image = await prepareGalleryPhoto(chosen)
    if (closed) return
    clearPreview()
    file = image
    preview.value = URL.createObjectURL(image)
  } catch (reason) {
    fileError.value = reason instanceof Error ? reason.message : 'Das Bild konnte nicht geöffnet werden.'
  } finally { preparing.value = false; input.value = '' }
}
async function submitPhoto() {
  if (!file) return
  fileError.value = ''
  if (await connection.upload(file)) clearPreview()
}
function vote(side: PhotoSide) {
  const match = view.value?.duel?.id
  if (match) void connection.action({ action: 'vote', match, side })
}
</script>

<template>
  <PhotoRoyaleFrame>
    <h1 class="royale-title">{{ content.title }}</h1>
    <p v-if="fileError || error" role="alert">{{ fileError || error }}</p>
    <template v-if="!view">
      <p>{{ content.prompt }}</p>
      <strong v-if="uploadUntil !== null" class="clock">{{ publicRemaining }} s</strong>
      <p role="status">{{ run ? 'Du wirst automatisch verbunden …' : 'Warte auf den Host …' }}</p>
    </template>
    <template v-else>
      <section v-if="view.stage === 'upload'" class="upload-area">
        <h2>{{ content.prompt }}</h2>
        <strong class="clock">{{ remaining }} s</strong>
        <p role="status">{{ view.submitted }} Fotos eingereicht</p>
        <p v-if="!view.ownUrl">Dein Foto wird auf der Leinwand gezeigt. Deine Stimme wird bei der Auflösung mit deinem Namen enthüllt.</p>
        <label class="picker">{{ view.ownUrl ? 'Anderes Foto auswählen' : 'Foto auswählen' }}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" :disabled="busy || preparing || !remaining" @change="choosePhoto" />
        </label>
        <p v-if="preparing" role="status">Bild wird vorbereitet …</p>
        <div v-if="preview" class="selection">
          <img :src="preview" alt="Vorschau des ausgewählten Bildes" />
          <div class="royale-actions">
            <DButton variant="primary" :disabled="busy || preparing || !remaining" @click="submitPhoto">{{ view.ownUrl ? 'Foto ersetzen' : 'Foto einreichen' }}</DButton>
            <DButton :disabled="busy" @click="clearPreview">Auswahl verwerfen</DButton>
          </div>
        </div>
        <div v-if="progress !== undefined" class="upload-progress" role="status">
          <progress :value="progress" max="100" aria-label="Uploadfortschritt" />
          {{ progress < 100 ? `Upload ${progress} %` : 'Server prüft das Foto …' }}
        </div>
        <div v-if="view.ownUrl" class="submitted" role="status">
          <strong>{{ view.excluded ? 'Einreichung vom Host ausgeschlossen' : 'Dein Foto wurde eingereicht' }}</strong>
          <img :src="view.ownUrl" alt="Dein eingereichtes Bild" />
        </div>
      </section>
      <p v-else-if="view.stage === 'review'">{{ view.submitted ? 'Mindestens zwei Bilder werden für das Turnier benötigt.' : 'Es wurde kein gültiges Bild eingereicht.' }}</p>
      <p v-else-if="view.stage === 'between' || view.stage === 'decision'">Warte auf das nächste Duell.</p>
      <p v-else-if="view.stage === 'empty'">Die Runde endet ohne Wertung.</p>
      <section v-if="view.champion" class="photo-champion">
        <h2><BirthdayPlayerIdentity :id="view.champion.id" :name="view.champion.name" size="large" show-character /> gewinnt!</h2>
      </section>
      <PhotoRoyaleDuel v-if="view.duel" :key="view.duel.id" :view="view" :remaining="remaining" :busy="busy" @vote="vote" />

    </template>
  </PhotoRoyaleFrame>
</template>

<style scoped>
 .upload-area,.selection,.submitted { display:grid; gap:8px; min-width:0 }
.upload-area h2,.upload-area p { margin:0 }
.clock { color:#fff; font:850 3rem ui-monospace,monospace }
.picker { position:relative; display:grid; place-items:center; min-height:48px; font-weight:800; background:#eee; color:#111; border-radius:6px; padding:7px; cursor:pointer }
.picker input { position:absolute; width:1px; height:1px; clip-path:inset(50%); }
.picker:focus-within { outline:3px solid #fff; outline-offset:3px }
.picker:has(input:disabled) { opacity:.65; cursor:default }
.selection img,.submitted img { width:100%; height:clamp(180px,42vh,440px); object-fit:contain; background:#0b0b10; border-radius:5px }
.upload-progress { display:grid; gap:3px }
.upload-progress progress { max-width:100%; accent-color:#ffd27c }
.submitted { padding:8px; border:1px solid #849d77; border-radius:6px }
.photo-champion { text-align:center; color:#ffdf91 }
.photo-champion h2 { margin:0 0 6px }
</style>
