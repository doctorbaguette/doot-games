<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'
import type { RelayValue } from '@doot-games/engine'
import type { PhotoAction, PhotoSide, StandardResults } from '@doot-games/sdk'
import { BirthdayPlayerIdentity, DButton } from '@doot-games/ui'
import { photoRandom, photoSecret, requestPhoto, usePhotoRoyale } from './client'
import type { PhotoRoyaleContent } from './block'
import PhotoRoyaleFrame from './PhotoRoyaleFrame.vue'
import PhotoRoyaleDuel from './PhotoRoyaleDuel.vue'
import PhotoRoyaleBracket from './PhotoRoyaleBracket.vue'

const props = defineProps<{ content: PhotoRoyaleContent }>()
const room = injectDootRoom()
const run = ref('')
const connection = usePhotoRoyale(run, true)
const { view, busy, error, remaining } = connection
const mounted = ref(false)
const setupError = ref('')
const finishing = ref(false)
const index = room.round.value.index
const channel = `photo-royale/${index}`
const storageKey = () => `doot-photo-royale:${room.code.value}:${room.meta.value?.sessionRunId ?? 'standalone'}:${index}`
const roster = computed(() => room.players.value.slice(0, 250).map(({ id, name }) => ({ id, name: name.slice(0, 100) })))
const rosterSignature = computed(() => JSON.stringify(roster.value))
let announcedDeadline: number | null | undefined
let sentRoster = ''
let lastRosterAttempt = 0

async function start() {
  if (!mounted.value || !room.ready.value || !room.isHost.value || room.phase.value !== 'active' || busy.value) return
  setupError.value = ''
  try {
    const key = storageKey()
    run.value = sessionStorage.getItem(key) ?? photoRandom(16)
    sessionStorage.setItem(key, run.value)
    const secret = photoSecret(`${key}:key`)
    const signature = rosterSignature.value
    if (await connection.action({
      action: 'create', room: room.code.value, secret, config: props.content,
      roster: { action: 'roster', players: roster.value },
    })) {
      sentRoster = signature
    }
  } catch {
    setupError.value = 'Bitte erlaube den Sitzungsspeicher, damit der Host das Turnier nach einem Refresh wieder öffnen kann.'
  }
}

async function syncRoster() {
  const snapshot = rosterSignature.value
  if (!view.value || busy.value || snapshot === sentRoster || Date.now() - lastRosterAttempt < 1500) return
  // Mark the current write before updating reactive busy state.
  lastRosterAttempt = Date.now()
  if (await connection.action({ action: 'roster', players: roster.value })) sentRoster = snapshot
}
watch([mounted, room.ready], () => { if (!run.value) void start() }, { immediate: true })
// The relay carries the opaque run ID and the public upload clock.
watch([view, room.ready], ([state, ready]) => {
  if (!state?.host || !ready) return
  const uploadUntil = state.stage === 'upload' ? state.deadline ?? null : null
  if (announcedDeadline === uploadUntil) return
  room.publishExtra(channel, { id: run.value, uploadUntil } as RelayValue)
  announcedDeadline = uploadUntil
})
watch([rosterSignature, busy, view], () => void syncRoster())
const grants = new Map<string, string>()
let revoke: (() => void) | undefined
onMounted(() => {
  mounted.value = true
  revoke = room.onExtra(`${channel}/join/*`, async (value, key) => {
    const player = key.split('/').at(-1)
    const claim = value as { run?: string; digest?: string } | null
    if (!player || !claim || claim.run !== run.value || typeof claim.digest !== 'string'
      || !/^[a-f0-9]{64}$/.test(claim.digest) || !roster.value.some(entry => entry.id === player)
      || grants.has(player)) return
    grants.set(player, claim.digest)
    try {
      await requestPhoto(`/api/photo-royale/${run.value}?host=1`, { action: 'authorize', player, digest: claim.digest })
    } catch { grants.delete(player) }
  })
})
onUnmounted(() => revoke?.())

const entries = computed(() => view.value?.host?.entries ?? [])
const validCount = computed(() => entries.value.filter(entry => !entry.excluded).length)
async function matchAction(action: 'close-vote' | 'reveal' | 'skip' | 'vote' | 'tie-break', side?: PhotoSide) {
  const match = view.value?.duel?.id
  if (!match) return
  const command: PhotoAction | undefined = action === 'vote' || action === 'tie-break'
    ? side ? { action, match, side } : undefined
    : { action, match }
  if (command) await connection.action(command)
}
async function finish() {
  const state = view.value
  if (!state || !['final', 'empty'].includes(state.stage) || finishing.value || !room.host.can('finish')) return
  finishing.value = true
  const results: StandardResults = {
    headline: state.champion ? `${state.champion.name} gewinnt PHOTO ROYALE!` : 'PHOTO ROYALE ohne Wertung',
    leaderboard: state.champion ? [{ id: state.champion.id, name: state.champion.name, score: props.content.maxPoints }] : [],
  }
  try { await room.host.finish(results as RelayValue) }
  finally { finishing.value = false }
}
async function abort() {
  if (await connection.action({ action: 'finish-empty' })) await finish()
}
async function clearPhotos() {
  if (window.confirm('Alle Fotos dieser Runde jetzt entfernen?')) await connection.action({ action: 'clear-photos' })
}
</script>

<template>
  <PhotoRoyaleFrame class="photo-royale-host">
    <h1 class="royale-title">{{ content.title }}</h1>
    <p v-if="setupError || error" role="alert">{{ setupError || error }}</p>
    <template v-if="!view">
      <p v-if="!error && !setupError" role="status">PHOTO ROYALE wird vorbereitet …</p>
      <DButton v-else variant="primary" :disabled="busy" @click="start">Erneut verbinden</DButton>
    </template>
    <template v-else>
      <div v-if="view.stage === 'upload' || view.stage === 'review'" class="collection">
        <h2>{{ content.prompt }}</h2>
        <div class="collection-status">
          <strong v-if="view.stage === 'upload'" class="clock">{{ remaining }} s</strong>
          <strong v-else>Upload beendet</strong>
          <span>{{ validCount }} gültige Einreichungen</span>
        </div>
        <p v-if="view.stage === 'review'" role="status">{{ validCount ? 'Mindestens zwei Bilder werden für das Turnier benötigt.' : 'Es wurde kein gültiges Bild eingereicht.' }}</p>
        <ul class="upload-roster" aria-label="Uploadstatus">
          <li v-for="player in view.host?.roster" :key="player.id">
            <BirthdayPlayerIdentity :id="player.id" :name="player.name" size="small" /> <strong>{{ { waiting: 'Offen', submitted: 'Eingereicht', excluded: 'Ausgeschlossen' }[player.status] }}</strong>
          </li>
        </ul>
        <div class="royale-actions">
          <DButton v-if="view.stage === 'upload'" :disabled="busy" @click="connection.action({ action: 'close-upload' })">Upload beenden</DButton>
          <template v-else>
            <DButton variant="primary" :disabled="busy" @click="connection.action({ action: 'reopen-upload' })">Upload erneut öffnen</DButton>
            <DButton :disabled="busy" @click="abort">Ohne Punkte zurück zum Board</DButton>
          </template>
        </div>
        <details class="moderation">
          <summary>Einreichungen prüfen</summary>
          <p v-if="!entries.length">Es wurde noch kein Foto eingereicht.</p>
          <div class="entries">
            <article v-for="(entry, entryIndex) in entries" :key="entry.id">
              <img :src="entry.url" alt="" loading="lazy" />
              <strong>Einreichung {{ entryIndex + 1 }}</strong>
              <DButton :disabled="busy" @click="connection.action({ action: 'exclude', id: entry.id, excluded: !entry.excluded })">
                {{ entry.excluded ? 'Wieder zulassen' : 'Ausschließen' }}
              </DButton>
            </article>
          </div>
        </details>
      </div>
      <template v-else>
        <section v-if="view.champion" class="photo-champion">
          <p>Turnier abgeschlossen · {{ content.maxPoints }} Punkte</p>
          <h2><BirthdayPlayerIdentity :id="view.champion.id" :name="view.champion.name" size="large" show-character /> gewinnt!</h2>
        </section>
        <PhotoRoyaleDuel v-if="view.duel" :key="view.duel.id" :view="view" :remaining="remaining" :busy="busy" host @vote="matchAction('vote', $event)" />
        <p v-if="view.stage === 'empty'">Für ein Turnier werden mindestens zwei gültige Bilder benötigt.</p>
        <div class="royale-actions">
          <DButton v-if="view.stage === 'between' || view.stage === 'decision'" variant="primary" :disabled="busy" @click="connection.action({ action: 'start-duel' })">{{ view.stage === 'between' ? 'Erstes Duell starten' : 'Nächstes Duell starten' }}</DButton>
          <DButton v-if="view.stage === 'vote'" :disabled="busy" @click="matchAction('close-vote')">Abstimmung beenden</DButton>
          <DButton v-if="view.stage === 'locked'" variant="primary" :disabled="busy" @click="matchAction('reveal')">Ergebnis enthüllen</DButton>
          <DButton v-if="view.stage === 'revealing'" :disabled="busy" @click="matchAction('skip')">Enthüllung überspringen</DButton>
          <template v-if="view.stage === 'tie'">
            <DButton variant="primary" :disabled="busy" @click="matchAction('tie-break', 'A')">Bild A gewinnt</DButton>
            <DButton variant="primary" :disabled="busy" @click="matchAction('tie-break', 'B')">Bild B gewinnt</DButton>
          </template>
          <template v-if="view.stage === 'final' || view.stage === 'empty'">
            <DButton variant="primary" :disabled="busy || finishing" @click="finish">Runde abschließen</DButton>
            <DButton v-if="!view.cleared" :disabled="busy || finishing" @click="clearPhotos">Fotos jetzt löschen</DButton>
          </template>
        </div>
        <PhotoRoyaleBracket :view="view" />
      </template>
    </template>
  </PhotoRoyaleFrame>
</template>

<style scoped>
.collection h2 { margin:0 0 8px; font-size:clamp(1.2rem,4vw,2.4rem) }
.collection-status { display:flex; flex-wrap:wrap; align-items:center; gap:12px }
.clock { color:#fff; font:850 clamp(2.6rem,7vw,5rem)/1.1 ui-monospace,monospace }
.upload-roster { display:flex; flex-wrap:wrap; gap:6px; padding:0; list-style:none; max-height:10rem; overflow:auto }
.upload-roster li { display:flex; flex-wrap:wrap; gap:8px; padding:5px 9px; border:1px solid #444; border-radius:4px; overflow-wrap:anywhere; min-width:0 }
.upload-roster strong { color:#eee }
.moderation { margin-top:14px }
summary { cursor:pointer; padding:6px 0 }
.entries { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr)); gap:8px }
.entries article { display:grid; align-content:start; gap:6px; min-width:0; background:#242333; padding:8px; border-radius:5px }
.entries img { width:100%; height:130px; object-fit:contain; background:#0b0b10 }
.entries strong { overflow-wrap:anywhere }
.photo-champion { border:1px solid #ffd27c; border-radius:7px; padding:12px; text-align:center; background:#251b23 }
.photo-champion h2 { color:#ffdf91; margin:4px 0 8px; font-size:clamp(1.5rem,5vw,3rem) }
.photo-champion p { margin:0 }
:global(.stage-wrap:has(.photo-royale-host)) { max-width:1680px }
:global(.stage-full:has(.photo-royale-host)) { flex:none }
</style>
