<script setup lang="ts">
/**
 * Hosts a SESSION: several games played back to back in one room (a "night of
 * games"). Players join once and stay for all of them; between games the room
 * keeps a cumulative session leaderboard (placement points per game). Client-only.
 *
 * It reuses the generic per-game machinery (resolve config -> wire derive/assign/
 * reveal -> LoadedGame) for each leg, renders the standard GameHost in `sessionMode`
 * (so the game's own "play again" CTA is hidden), and drives the next leg with the
 * engine's `room.host.nextGame`. Custom-flow games (their own Host + /x/ state) are
 * excluded, since nextGame only resets the engine, not their bespoke state.
 */
import { createClaspRelay } from '@doot-games/engine'
import { provideDootRoom, useDootRoom } from '@doot-games/engine/vue'
import {
  GameHost,
  getPlugin,
  listPlugins,
} from '@doot-games/games'
import type { BoardDefinition, GamePlugin, StandardResults } from '@doot-games/sdk'
import { DootLogo, Stage } from '@doot-games/ui'
import { computed, onMounted, onScopeDispose, reactive, ref, watch } from 'vue'
import { readSessionProgress } from '../utils/sessionProgress'
import { sessionPlacementPoints } from '../utils/sessionScoring'
import { buildSessionGame } from '../utils/sessionGameAdapter'

// `gameIds`: a saved playlist's lineup (from /host/playlist/[id]); when given, the
// picker is skipped and the session starts on that lineup.
const props = defineProps<{ gameIds?: string[]; boardPrototype?: boolean; boardDefinition?: BoardDefinition; boardSourceId?: string; boardMediaUrls?: Record<string, string>; testRoom?: boolean; testImages?: boolean; offerTest?: boolean }>()
const isBoard = computed(() => !!props.boardPrototype || !!props.boardDefinition)
const runtime = useRuntimeConfig()
const themeState = useState<string>('doot-theme', () => 'doot')
const themeId = themeState.value

// A per-tab host identity that survives a reload, so the session host resumes the same
// room instead of stranding players on a regenerated code (see useHostSession). A saved
// playlist gets its own context (a different playlist starts a fresh room); the ad-hoc
// picker uses a stable context so it resumes on refresh.
const sessionContext = props.boardSourceId ? `birthday-board:${props.boardSourceId}${props.testRoom ? ':test' : ''}${props.testImages ? ':images' : ''}` : props.boardPrototype ? 'birthday-board-prototype' : props.gameIds?.length ? `pl:${props.gameIds.join(',')}` : 'session'
const { room: roomCode, token: hostToken } = useHostSession({ context: sessionContext })
const relay = createClaspRelay(runtime.public.relayUrl as string, { name: 'doot-session-host' }, { assets: createEphemeralAssets(roomCode) })
const room = useDootRoom({ relay, room: roomCode, role: 'host', hostToken, nameFilter: playerNameFilter })
// Close the socket (and stop the reconnect supervisor) when this host unmounts.
onScopeDispose(() => relay.close())
provideDootRoom(room)
watch(() => room.code.value, (c) => persistHostRoom(sessionContext, c))

/** The generic (non-custom-flow) flagship games a session can sequence. */
const candidates = listPlugins()
  .filter((p) => p.manifest.flagship && !p.components?.Host)
  .sort((a, b) => a.manifest.name.localeCompare(b.manifest.name))

const picks = ref<string[]>([])
const idx = ref(-1) // -1 = setup; 0..n-1 = the current leg
const finished = ref(false)
const captured = ref(-1) // the last leg whose results were folded into the session
const sessionScores = reactive(new Map<string, { name: string; points: number }>())

const currentPlugin = computed<GamePlugin | undefined>(() =>
  idx.value >= 0 && idx.value < picks.value.length ? getPlugin(picks.value[idx.value]!) : undefined,
)
const sessionBoard = computed(() =>
  [...sessionScores.entries()]
    .map(([id, v]) => ({ id, name: v.name, points: v.points }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)),
)

/** Build a full LoadedGame for one plugin (config + the two-phase wiring). */
function buildLoaded(plugin: GamePlugin) {
  const base = plugin.buildConfig ? plugin.buildConfig(roomCode) : plugin.defaultConfig
  return buildSessionGame(plugin, base, room.runtime, themeId)
}

function toggle(id: string) {
  const i = picks.value.indexOf(id)
  if (i >= 0) picks.value.splice(i, 1)
  else picks.value.push(id)
}

function startSession() {
  if (!picks.value.length) return
  idx.value = 0
  const plugin = currentPlugin.value
  if (plugin) room.host.loadGame(buildLoaded(plugin) as never)
}

// Restore synchronously during setup, before connect() reaches the engine's
// resume step. Scope to this tab's existing room identity, not just the lineup.
const progressKey = `doot-session-progress:${roomCode}:${hostToken}`
let restoredProgress = false
try {
  const saved = isBoard.value ? null : readSessionProgress(sessionStorage.getItem(progressKey), candidates.map(p => p.manifest.id))
  if (saved) {
    picks.value = saved.picks
    idx.value = saved.index
    captured.value = saved.captured
    finished.value = saved.finished
    for (const [id, score] of saved.scores) sessionScores.set(id, score)
    const plugin = currentPlugin.value
    if (plugin) {
      room.host.loadGame(buildLoaded(plugin) as never)
      restoredProgress = true
    }
  }
} catch { /* Storage may be unavailable in private browser modes. */ }
watch(
  () => ({ version: 1, picks: picks.value, index: idx.value, captured: captured.value, finished: finished.value, scores: [...sessionScores] }),
  value => {
    if (value.index < 0) return
    try { sessionStorage.setItem(progressKey, JSON.stringify(value)) } catch { /* Optional tab recovery. */ }
  },
  { deep: true },
)

// A saved playlist: keep only games this session can sequence (known + generic), in
// the saved order, and start straight away (skipping the picker).
onMounted(() => {
  if (isBoard.value) return
  if (restoredProgress) return
  const ids = (props.gameIds ?? []).filter((id) => candidates.some((c) => c.manifest.id === id))
  if (ids.length) {
    picks.value = ids
    startSession()
  }
})

// Save the current lineup as a reusable playlist (needs a login, like saving a game).
const saveName = ref('')
const savedId = ref('')
const saveError = ref('')
async function saveLineup() {
  if (!picks.value.length) return
  saveError.value = ''
  try {
    const r = await $fetch<{ id: string }>('/api/playlists', {
      method: 'POST',
      body: { name: saveName.value.trim() || 'My session', games: picks.value },
    })
    savedId.value = r.id
  } catch (e) {
    saveError.value = (e as { statusCode?: number })?.statusCode === 401 ? 'Log in to save a lineup.' : 'Could not save.'
  }
}

/** Placement points for one game's leaderboard: 1st 5, 2nd 3, 3rd 2, the rest 1
 *  (only players who actually scored). Folded once per leg. */
function foldResults() {
  const results = room.results.value as StandardResults | undefined
  sessionPlacementPoints(results).forEach(e => {
    const cur = sessionScores.get(e.id) ?? { name: e.name, points: 0 }
    sessionScores.set(e.id, { name: e.name, points: cur.points + e.points })
  })
}

// Fold the leg's scores into the session the moment its results land (once per leg),
// so the between-games bar shows up-to-date session standings.
watch(
  () => room.phase.value,
  (ph) => {
    if (ph === 'results' && idx.value >= 0 && captured.value !== idx.value) {
      foldResults()
      captured.value = idx.value
    }
  },
)

function advance() {
  if (idx.value < picks.value.length - 1) {
    idx.value += 1
    const plugin = currentPlugin.value
    if (plugin) room.host.nextGame(buildLoaded(plugin) as never)
  } else {
    finished.value = true
  }
}

const atResults = computed(() => room.phase.value === 'results')
const isLastGame = computed(() => idx.value >= picks.value.length - 1)
const playerCount = computed(() => room.players.value.length)

// "New room": drop this tab's room and reload for a brand-new code + clean roster. Only
// when NOT mid-game (the setup screen or between/after games), never mid-round.
const canNewRoom = computed(() => room.phase.value !== 'active')
function newRoom() {
  if (room.phase.value === 'active') return
  resetHostSession(sessionContext)
  if (typeof window !== 'undefined') window.location.reload()
}
function newBoardShow() {
  if (!canNewRoom.value || !window.confirm('Neuen Raum mit dem aktuell gespeicherten Board erstellen? Der neue Raum beginnt mit einer leeren Lobby und ohne Punkte.')) return
  resetHostSession(sessionContext)
  window.location.reload()
}
function openPresentation() {
  window.open(`/presentation/${encodeURIComponent(room.code.value)}`, '_blank', 'popup,noopener,width=1280,height=720')
}
</script>

<template>
  <Stage :class="{ 'birthday-desktop birthday-host-control': isBoard }">
    <template #bar>
      <NuxtLink to="/" class="home-link" aria-label="Doot home"><DootLogo :size="40" /></NuxtLink>
      <div class="bar-right">
        <span v-if="idx >= 0 && !finished" class="chip">Game {{ idx + 1 }}/{{ picks.length }}</span>
        <span v-if="isBoard" class="chip">Host Control · {{ room.connected.value ? 'Verbunden' : 'Verbindet …' }}</span>
        <span class="chip">{{ playerCount }} {{ isBoard ? 'Spieler' : playerCount === 1 ? 'player' : 'players' }}</span>
        <span class="code mono">{{ room.code.value }}</span>
        <button v-if="isBoard" type="button" class="btn btn-primary" :disabled="!room.ready.value" @click="openPresentation">Präsentation öffnen</button>
        <button v-if="canNewRoom && !isBoard" type="button" class="newroom" title="Start a fresh room with a new code" @click="newRoom">New room</button>
        <button v-if="canNewRoom && isBoard && boardSourceId !== 'local-board'" type="button" class="newroom" @click="newBoardShow">Neuen Raum erstellen</button>
      </div>
    </template>

    <!-- SETUP: pick the games -->
    <div v-if="offerTest && !testRoom" class="test-links">
      <a class="btn btn-ghost" :href="`/host/playlist/${boardSourceId}?test=1`">Entwicklungstestraum öffnen</a>
      <a class="btn btn-ghost" :href="`/host/playlist/${boardSourceId}?test=1&images=1`">Testraum mit Originalbildern öffnen</a>
    </div>
    <BirthdayBoardSession v-if="isBoard" :test-room="testRoom" :test-images="testImages" :host-token="hostToken" :theme-id="themeId" :definition="boardDefinition" :source-id="boardSourceId" :media-urls="boardMediaUrls" />
    <div v-else-if="idx === -1" class="setup">
      <h1>Build your session</h1>
      <p class="lead">Pick the games to play back to back. Everyone joins once and stays for the whole night.</p>
      <div class="picks" role="group" aria-label="Pick games">
        <button
          v-for="p in candidates"
          :key="p.manifest.id"
          type="button"
          class="pick"
          :class="{ on: picks.includes(p.manifest.id) }"
          :aria-pressed="picks.includes(p.manifest.id)"
          @click="toggle(p.manifest.id)"
        >
          <span class="pick-name">{{ p.manifest.name }}</span>
          <span v-if="picks.includes(p.manifest.id)" class="pick-order mono">{{ picks.indexOf(p.manifest.id) + 1 }}</span>
        </button>
      </div>
      <button type="button" class="btn btn-primary btn-lg start" :disabled="!picks.length" @click="startSession">
        Start session ({{ picks.length }} {{ picks.length === 1 ? 'game' : 'games' }})
      </button>
      <div v-if="picks.length" class="save-row">
        <template v-if="!savedId">
          <input v-model="saveName" class="save-input" maxlength="120" placeholder="Name this lineup (optional)" aria-label="Lineup name" />
          <button type="button" class="btn btn-ghost" @click="saveLineup">Save lineup</button>
          <span v-if="saveError" class="save-err">{{ saveError }}</span>
        </template>
        <p v-else class="save-ok">Saved. Host it any time at <a :href="`/host/playlist/${savedId}`" class="mono">/host/playlist/{{ savedId }}</a></p>
      </div>
    </div>

    <!-- DONE: the final session leaderboard -->
    <div v-else-if="finished" class="session-done">
      <div class="kicker">That's a night</div>
      <h1>Session champions</h1>
      <ol class="session-board big">
        <li v-for="(e, i) in sessionBoard" :key="e.id" :class="{ win: i === 0 }">
          <span class="sb-rank mono">{{ i + 1 }}</span>
          <span class="sb-name">{{ e.name }}</span>
          <span class="sb-pts mono">{{ e.points }}</span>
        </li>
      </ol>
      <p v-if="!sessionBoard.length" class="lead">Nobody put points on the board. Run it back!</p>
      <a class="btn btn-primary btn-lg" href="/">Home</a>
    </div>

    <!-- PLAYING: the current game + (at results) the session bar -->
    <template v-else-if="currentPlugin">
      <GameHost :plugin="currentPlugin" :session-mode="true" />
      <div v-if="atResults" class="session-bar">
        <div class="sb-standings" aria-label="Session standings">
          <span class="sb-label">Session</span>
          <span v-for="(e, i) in sessionBoard.slice(0, 5)" :key="e.id" class="sb-chip" :class="{ lead: i === 0 }">
            {{ i + 1 }}. {{ e.name }} <b>{{ e.points }}</b>
          </span>
          <span v-if="!sessionBoard.length" class="sb-chip">No points yet</span>
        </div>
        <button type="button" class="btn btn-primary btn-lg" @click="advance">
          {{ isLastGame ? 'Finish session →' : 'Next game →' }}
        </button>
      </div>
    </template>
  </Stage>
</template>

<style scoped>
:global(body:has(.birthday-desktop)) { background:#0d1016 }
.birthday-host-control { max-width:1420px; padding-block-start:12px }
.test-links { display:flex; flex-wrap:wrap; gap:8px }
.birthday-host-control :deep(.stage-bar) { margin-bottom:10px }
.birthday-host-control .bar-right .btn { min-height:38px; padding-block:6px }
.home-link { display: inline-flex; align-items: center; border-radius: 10px; }
.home-link:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; }
.bar-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.chip {
  font-weight: 700; font-size: 13px; border: var(--bd) solid var(--line-soft);
  background: var(--surface); border-radius: 999px; padding: 6px 13px;
}
.code { font-weight: 700; font-size: 22px; letter-spacing: 0.3em; color: var(--primary); padding-left: 0.3em; }
.newroom { font-weight: 700; font-size: 12px; border: var(--bd) solid var(--line-soft); background: var(--surface); color: var(--ink-soft); border-radius: 999px; padding: 6px 12px; cursor: pointer; }
.newroom:hover { color: var(--ink); border-color: var(--line); }
.newroom:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }

.setup, .session-done {
  flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 18px; text-align: center; padding: 24px;
}
.setup h1, .session-done h1 { font-size: clamp(30px, 6vw, 52px); font-weight: 800; }
.lead { color: var(--ink-soft); max-width: 50ch; line-height: 1.5; }
.kicker { text-transform: uppercase; letter-spacing: 0.1em; font-weight: 800; color: var(--ink-soft); font-size: 13px; }
.picks {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 12px; width: min(900px, 100%);
}
.pick {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  font: inherit; font-weight: 700; cursor: pointer; text-align: left;
  background: var(--surface-2); border: 2px solid var(--line-soft); border-radius: 14px; padding: 14px 16px;
  transition: border-color 0.1s, transform 0.1s;
}
.pick:hover { transform: translateY(-1px); }
.pick.on { border-color: var(--primary); background: color-mix(in srgb, var(--primary) 12%, var(--surface-2)); }
.pick-order {
  flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
  background: var(--primary); color: var(--primary-ink); font-weight: 800; font-size: 13px;
}
.start { margin-top: 6px; }
.save-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center; }
.save-input {
  font: inherit; font-size: 15px; padding: 9px 13px; border-radius: 10px;
  border: var(--bd) solid var(--line-soft); background: var(--surface-2); color: var(--ink); min-width: 240px;
}
.save-err { color: var(--primary); font-weight: 700; font-size: 13px; }
.save-ok { color: var(--ink-soft); font-weight: 600; }
.save-ok a { color: var(--primary); }

.session-bar {
  flex: none; margin-top: 14px; display: flex; align-items: center; justify-content: space-between;
  gap: 16px; flex-wrap: wrap; padding: 12px 16px; border-radius: 16px;
  border: var(--bd) solid var(--primary); background: color-mix(in srgb, var(--primary) 8%, var(--surface));
}
.sb-standings { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.sb-label { font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; font-size: 12px; color: var(--ink-soft); }
.sb-chip {
  font-weight: 700; font-size: 14px; background: var(--surface); border: var(--bd) solid var(--line-soft);
  border-radius: 999px; padding: 5px 12px;
}
.sb-chip.lead { border-color: var(--c5); }
.session-board { list-style: none; display: grid; gap: 10px; width: min(560px, 92%); margin: 0; padding: 0; }
.session-board li {
  display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 14px;
  background: var(--surface-2); border: var(--bd) solid var(--line-soft); border-radius: 14px; padding: 14px 18px;
}
.session-board li.win { border-color: var(--c5); background: color-mix(in srgb, var(--c5) 14%, var(--surface-2)); }
.sb-rank { font-weight: 800; color: var(--ink-soft); }
.sb-name { font-family: var(--font-display); font-weight: 800; font-size: clamp(18px, 2.4vw, 24px); overflow-wrap: anywhere; }
.sb-pts { font-weight: 800; font-size: clamp(20px, 2.6vw, 28px); color: var(--c5); }
@media(max-width:700px) { .newroom { min-height:44px; }.bar-right { min-width:0; }.session-bar .btn { max-width:100%; white-space:normal; }.save-input { min-width:0; width:100%; }.birthday-session :deep(.btn) { max-width:100%; white-space:normal; min-height:44px; overflow-wrap:anywhere; } }
</style>
<style src="../assets/birthday-desktop.css"></style>
