<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'
import { GameHost, birthdayTournamentOutcome, settledRaceBets, type HorseRaceContent } from '@doot-games/games'
import { QrCode } from '@doot-games/ui'
import type { RelayValue } from '@doot-games/engine'
import { boardCells, boardMediaIds, publicBoard, type BoardDefinition, type StandardResults } from '@doot-games/sdk'
import { BIRTHDAY_BOARD_CHANNEL, birthdayDrawingWinners, birthdayHasStarted, executionId, finishBirthdayCell, startBirthdayCell, type BirthdayCellId } from '../utils/birthdayBoard'
import { birthdayGameForField } from '../utils/birthdayBoardGames'
import { freezeBirthdayShow, readBirthdayShow, updateIdleBirthdayShow, type BirthdayShowSnapshot } from '../utils/birthdayShowSnapshot'
import { buildSessionGame } from '../utils/sessionGameAdapter'

const props = defineProps<{ hostToken: string; themeId: string; definition?: BoardDefinition; sourceId?: string; mediaUrls?: Record<string, string>; testRoom?: boolean; testImages?: boolean }>()
const room = injectDootRoom()
const storageKey = () => `doot-birthday-board:${room.code.value}:${props.hostToken}`
const error = ref('')
const local = props.sourceId === 'local-board' && !props.testRoom
const dev = import.meta.dev
let saved: BirthdayShowSnapshot | null = null
const source = props.testRoom ? `${props.sourceId}:test${props.testImages ? ':images' : ''}` : props.sourceId ?? 'prototype'
try { saved = readBirthdayShow(sessionStorage.getItem(storageKey()), source) } catch { /* Optional refresh storage. */ }
// Older test snapshots could contain real avatar URLs. Keep their progress and
// rebuild their display URLs under the current test room's image setting.
if (saved?.definition && props.testRoom && !props.testImages) {
  saved.mediaUrls = Object.fromEntries(boardMediaIds(saved.definition).map(id => [id, '/favicon.svg']))
  saved.state.board = publicBoard(saved.definition, saved.mediaUrls)
}
if (saved && !birthdayHasStarted(saved.state) && props.definition) {
  saved.definition = props.definition
  saved.mediaUrls = { ...props.mediaUrls }
  saved.state.board = publicBoard(props.definition, saved.mediaUrls)
}
if (saved && local && props.definition) updateIdleBirthdayShow(saved, props.definition, { ...props.mediaUrls })
const snapshot = ref(saved ?? freezeBirthdayShow(props.definition, source, props.mediaUrls))
const state = computed({ get: () => snapshot.value.state, set: value => { snapshot.value.state = value } })
const started = computed(() => birthdayHasStarted(state.value))
const canStart = computed(() => room.isHost.value && room.ready.value && room.connected.value)
const busy = ref(false)
const active = computed(() => state.value.active)
const activeField = computed(() => snapshot.value.definition && boardCells(snapshot.value.definition).find(field => field.id === active.value?.cellId))
const isGrid = computed(() => snapshot.value.definition?.version === 2)
const plugin = computed(() => active.value ? birthdayGameForField(active.value.cellId, snapshot.value.definition, snapshot.value.mediaUrls).plugin : undefined)
const matchingRun = computed(() => !!active.value && room.meta.value?.sessionRunId === active.value.runId)
const atResults = computed(() => matchingRun.value && room.phase.value === 'results' && !!room.results.value)
const needsRestart = computed(() => !!active.value && room.ready.value && (!matchingRun.value || room.phase.value === 'lobby'))
const joinUrl = computed(() => `${window.location.origin}/play/${room.code.value}`)
const activeType = computed(() => activeField.value?.target.game)
const quizAnswer = computed(() => activeType.value === 'brains' || active.value?.cellId === 'brains'
  ? (room.answerKeyFor(0) as { correct?: number; explanation?: string } | undefined)
  : undefined)
const quizOption = computed(() => {
  const index = quizAnswer.value?.correct
  if (index === undefined) return ''
  const content = room.runtimeContentFor(0) ?? (room.config.value as { rounds?: Array<{ content?: unknown }> } | undefined)?.rounds?.[0]?.content
  return (content as { options?: Array<{ label: string }> } | undefined)?.options?.[index]?.label ?? ''
})

function loaded(cell: BirthdayCellId, runId: string) {
  const game = birthdayGameForField(cell, snapshot.value.definition, snapshot.value.mediaUrls)
  return buildSessionGame(game.plugin, game.config, room.runtime, props.themeId, runId, props.hostToken)
}
// The component mounts synchronously in setup, before the pending relay connect
// resumes. Load the same run for recovery, also on the board (for later cleanup).
if (state.value.lastRun) {
  try { room.host.loadGame(loaded(state.value.lastRun.cellId, state.value.lastRun.runId)) }
  catch (e) { error.value = e instanceof Error ? e.message : 'Spiel konnte nicht geladen werden.' }
}

function persist() {
  try { sessionStorage.setItem(storageKey(), JSON.stringify(snapshot.value)) }
  catch { error.value = 'Der Browser kann den Board-Fortschritt nicht speichern. Bitte diese Registerkarte geöffnet lassen.' }
}
const avatars = useBirthdayCharacterHost(room, snapshot, persist)
watch([() => snapshot.value.state, room.ready, room.connected, room.code], () => {
  persist()
  if (!room.ready.value || !room.connected.value) return
  const { board, ...progress } = state.value
  room.publishExtra(BIRTHDAY_BOARD_CHANNEL, (started.value && board ? { ...progress, board } : progress) as unknown as RelayValue)
}, { deep: true, immediate: true })

function startShow() {
  if (!canStart.value || started.value) return
  state.value = { ...state.value, started: true }
}

function restartShow() {
  if (!canStart.value || busy.value || !started.value) return
  if (!window.confirm('Gameshow neu starten? Gespielte Felder und Punkte werden zurückgesetzt. Die Spieler bleiben im selben Raum.')) return
  room.host.abort()
  state.value = { ...state.value, started: false, active: null, lastRun: null, completed: [], nextPickerId: undefined }
  error.value = ''
  refreshOnFocus()
}

async function refreshLocalBoard() {
  const latest = await $fetch<{ board: BoardDefinition; mediaUrls: Record<string, string> }>('/api/playlists/local-board')
  if (active.value) return
  if (!updateIdleBirthdayShow(snapshot.value, latest.board, latest.mediaUrls)) {
    throw new Error('Das gespeicherte Brett entfernt Felder mit Show-Fortschritt. Die Regie behält diesen Stand bei.')
  }
}
function refreshOnFocus() {
  if (!local || active.value || busy.value) return
  void refreshLocalBoard().catch(() => { /* Starting a field reports refresh errors in the board. */ })
}
onMounted(() => { if (local) window.addEventListener('focus', refreshOnFocus) })
onUnmounted(() => { if (local) window.removeEventListener('focus', refreshOnFocus) })

async function launch(cell: BirthdayCellId) {
  if ((!started.value && !local) || !canStart.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (local) await refreshLocalBoard()
    const next = startBirthdayCell(state.value, cell)
    const run = next.active!
    room.host.nextGame(loaded(cell, run.runId))
    state.value = next
  } catch (e) { error.value = e instanceof Error ? e.message : 'Feld konnte nicht gestartet werden.' }
  finally { busy.value = false }
}
function returnToBoard() {
  if (!room.isHost.value || !atResults.value || !active.value || busy.value) return
  const cell = active.value.cellId
  const game = activeType.value ?? cell as 'brains' | 'draw' | 'versus'
  try {
    const summary = room.results.value as unknown as StandardResults
    const outcome = game === 'versus' ? birthdayTournamentOutcome((room.runtimeContentFor(0) as { tournament?: unknown } | undefined)?.tournament)
      : game === 'horse-race'
      ? { game, bets: settledRaceBets((room.runtimeContentFor(0) as unknown as HorseRaceContent | undefined)?.races ?? []) }
      : { game, ...(game === 'star-rating' ? { filmCount: activeField.value?.target['star-rating']?.films.length } : {}), ...(game === 'draw' ? { winnerIds: birthdayDrawingWinners(room.roundRevealFor(1), room.answerKeyFor(1)) } : {}),
        ...(game === 'photo-royale' ? { winnerIds: summary.leaderboard?.slice(0, 1).flatMap(entry => entry.id ? [entry.id] : []) } : {}),
        ...(game === 'tier-match' || game === 'map-attack' ? { winnerIds: rankedWinners(game, room.roundRevealFor(0)) } : {}) }
    state.value = finishBirthdayCell(state.value, active.value.runId, summary, { ...outcome, maxPoints: activeField.value?.value })
  } catch (e) { error.value = e instanceof Error ? e.message : 'Punkte konnten nicht übernommen werden.' }
  refreshOnFocus()
}
function rankedWinners(game: 'tier-match' | 'map-attack', raw: unknown) {
  const rankings = (raw as { rankings?: Array<{ id: string; rank?: number; hits: number; distance?: number | null }> } | undefined)?.rankings ?? []
  const top = rankings[0]
  if (!top) return []
  if (game === 'tier-match') return rankings.filter(row => row.hits > 0 && row.hits === top.hits).map(row => row.id)
  return rankings.filter(row => row.rank === 1 && (row.hits > 0 || row.distance != null)).map(row => row.id)
}
watch([atResults, plugin, room.ready], ([done, game, ready]) => {
  if (!isGrid.value && done && ready && (game?.manifest.id === 'photo-royale' || game?.manifest.id === 'map-attack')) returnToBoard()
}, { immediate: true })
function chooseNextPicker(id: string) {
  if (!active.value && state.value.completed.at(-1)?.winners?.some(winner => winner.id === id)) state.value = { ...state.value, nextPickerId: id }
}
function abortGame() {
  if (!room.isHost.value || !room.ready.value || !active.value || atResults.value) return
  if (isGrid.value && !window.confirm('Dieses Spiel abbrechen und ohne Wertung zum Board zurückkehren?')) return
  if (matchingRun.value) room.host.abort()
  state.value = { ...state.value, active: null }
  error.value = ''
}
function restart() {
  if (!room.isHost.value || !needsRestart.value || !active.value || busy.value) return
  const run = { cellId: active.value.cellId, runId: executionId() }
  try {
    room.host.nextGame(loaded(run.cellId, run.runId))
    state.value = { ...state.value, active: run, lastRun: run }
    error.value = ''
  } catch (e) { error.value = e instanceof Error ? e.message : 'Neustart fehlgeschlagen.' }
}
</script>

<template>
  <div class="birthday-session">
    <BirthdayTestMenu v-if="testRoom || (local && dev)" :key="room.code.value" :state="state" :saved-bots="snapshot.characterBots" :real-images="testImages || local" :central-board="local"
      @avatar-join="avatars.addBot" @avatar-bots="avatars.keepBots" />
    <div v-if="local && started" class="return">
      <button type="button" class="btn btn-ghost" :disabled="!canStart || busy" @click="restartShow">Gameshow neu starten</button>
    </div>
    <p v-if="snapshot.definition && !active && !testRoom && !local" class="notice">Änderungen im <NuxtLink :to="`/boards/${sourceId}`" target="_blank">Board-Editor</NuxtLink> gelten ab der nächsten Gameshow.</p>
    <p v-if="error || room.error.value" class="notice" role="alert">{{ error || room.error.value }}</p>
    <template v-if="!started && !local">
      <div class="join lobby-join">
        <QrCode :value="joinUrl" :size="128" />
        <div><h2>Raumcode {{ room.code.value }}</h2><a :href="joinUrl" target="_blank" rel="noopener">Spieleransicht öffnen</a></div>
      </div>
      <BirthdayLobby :players="room.players.value" :state="avatars.state.value" host @correct="avatars.correct" />
      <p v-if="!avatars.state.value.choices.length" class="notice" role="status">Für diese Gameshow sind keine Spielercharaktere hinterlegt. Teilnehmer spielen mit ihren Initialen.</p>
      <div class="return"><button type="button" class="btn btn-primary btn-lg" :disabled="!canStart" @click="startShow">Gameshow starten</button></div>
    </template>
    <template v-else-if="!active">
      <details class="join"><summary>Beitritt · {{ room.code.value }}</summary><QrCode :value="joinUrl" :size="112" /><a :href="joinUrl" target="_blank" rel="noopener">{{ joinUrl }}</a></details>
      <NuxtLink v-if="local" to="/boards/local-board" class="btn btn-ghost">Spielbrett bearbeiten</NuxtLink>
      <BirthdayLobby :players="room.players.value" :state="avatars.state.value" host @correct="avatars.correct" />
      <BirthdayBoard :state="state" host :disabled="!room.ready.value || !room.connected.value || busy" @select="launch" @picker="chooseNextPicker" />
    </template>
    <div v-else-if="needsRestart" class="notice" role="alert">
      <h2>Dieses Feld muss neu gestartet werden</h2><p>Doot konnte das laufende Spiel nach dem Refresh nicht wiederherstellen. Bereits abgeschlossene Felder und Session-Punkte bleiben erhalten. Der Neustart verwirft nur das unvollständige Feld.</p>
      <button type="button" class="btn btn-primary" @click="restart">Unvollständiges Feld neu starten</button>
    </div>
    <template v-else-if="plugin && matchingRun">
      <div v-if="isGrid" class="control-heading">
        <h1>{{ activeField?.label }}</h1>
        <details><summary>Spielerstatus · {{ room.players.value.length }}</summary><BirthdayLobby :players="room.players.value" :state="avatars.state.value" /></details>
        <details><summary>Board-Fortschritt · {{ state.completed.length }} Spiele absolviert</summary><BirthdayBoard :state="state" progress-only /></details>
        <details v-if="quizOption || activeType === 'map-attack' || activeType === 'tier-match'" aria-label="Private Lösung">
          <summary>Private Lösung</summary>
          <p v-if="quizOption"><strong>{{ quizOption }}</strong><br />{{ quizAnswer?.explanation }}</p>
          <ul v-else-if="activeType === 'map-attack'">
            <li v-for="(location, index) in activeField?.target['map-attack']?.solution" :key="index">{{ location.name || `Ort ${index + 1}` }} · {{ location.lat }}, {{ location.lng }}</li>
          </ul>
          <ul v-else>
            <li v-for="object in activeField?.target['tier-match']?.objects" :key="object.id">{{ object.name }} · {{ object.tier }}</li>
          </ul>
        </details>
      </div>
      <SessionGameSurface :key="active.runId" :plugin="plugin" :view="GameHost" :execution-id="active.runId" :birthday-state="state" host />
      <div v-if="atResults && (isGrid || !['photo-royale', 'map-attack'].includes(plugin.manifest.id) || error)" class="return"><button type="button" class="btn btn-primary btn-lg" @click="returnToBoard">Zurück zum Board · Feld abschließen</button></div>
    </template>
    <p v-else class="notice">Spiel wird geladen …</p>
    <div v-if="active && (isGrid || plugin?.manifest.id === 'map-attack' || activeType === 'horse-race') && room.ready.value && !atResults" class="return">
      <button type="button" class="btn btn-ghost" @click="abortGame">{{ !isGrid && plugin?.manifest.id === 'map-attack' ? 'MAP ATTACK abbrechen · ohne Punkte zurück' : 'Spiel abbrechen · ohne Punkte zurück' }}</button>
    </div>
  </div>
</template>

<style scoped>
.birthday-session { flex:1; min-width:0; display:flex; flex-direction:column; }.return { display:flex; justify-content:center; padding:18px; }.notice { padding:20px; border:1px solid var(--line); border-radius:12px; margin:12px; }
.join,.control-heading { padding:10px; margin-bottom:8px; border:1px solid var(--line); border-radius:8px }
.control-heading h1 { margin:0 0 6px; font-size:clamp(1.2rem,2vw,1.8rem) }
.birthday-session :deep(.birthday-board) { padding:10px 0 }
.birthday-session :deep(.birthday-board header) { margin-bottom:14px }
.birthday-session :deep(.game-tile > .btn) { min-height:34px; padding-block:4px }
summary { cursor:pointer; padding:5px 0 }
.join a { margin-left:12px }
.lobby-join { display:flex; flex-wrap:wrap; align-items:center; gap:16px; padding:16px }
.lobby-join h2 { margin:0 12px 4px }
:global(.stage-wrap:has(.birthday-session .map-host)) { max-width:1840px }
</style>
