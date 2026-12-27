<script setup lang="ts">
/**
 * Joins a room from a phone. Client-only: it connects as a player, waits for
 * the host's published meta to learn which plugin is running, then provides the
 * room to that plugin's Player view and renders it.
 */
import { createClaspRelay } from '@doot-games/engine'
import { provideDootRoom, useDootRoom } from '@doot-games/engine/vue'
import { GamePlayer, getPlugin } from '@doot-games/games'
import { Avatar, BirthdayPlayerIdentity, PhoneShell } from '@doot-games/ui'
import { computed, onScopeDispose, ref, watch } from 'vue'
import { birthdayHasStarted } from '../utils/birthdayBoard'

const props = defineProps<{ room: string; name: string }>()
const runtime = useRuntimeConfig()

const relay = createClaspRelay(runtime.public.relayUrl as string, { name: `doot-player:${props.name}` }, { assets: createEphemeralAssets(props.room) })
const room = useDootRoom({ relay, room: props.room, role: 'player', name: props.name, nameFilter: playerNameFilter })
provideDootRoom(room)
const birthdayBoard = useBirthdayBoard(room)
const characters = useBirthdayCharacterPlayer(room, birthdayBoard)
const boardRunReady = computed(() => !!birthdayBoard.value?.active && room.meta.value?.sessionRunId === birthdayBoard.value.active.runId)

// Adopt the host's per-game theme once meta arrives; the app's global
// ThemeProvider (driven by this state) then restyles the play surface.
const activeTheme = useState<string>('doot-theme', () => 'doot')
watch(
  () => room.theme.value,
  (t) => {
    if (t) activeTheme.value = t
  },
)

const code = props.room
const plugin = computed(() => {
  const id = room.meta.value?.pluginId
  return id ? getPlugin(id) : undefined
})
const PlayerView = computed(() => plugin.value?.components?.Player ?? GamePlayer)
// Once we've seen the room (ready) but the host's heartbeat has lapsed, the big
// screen has gone away; tell the player rather than leaving them stuck.
const hostGone = computed(() => room.ready.value && !room.hostPresent.value)

// A live host publishes meta (persisted on the relay with a TTL) within a beat
// of subscribing, so if none has arrived after a grace window the code is wrong
// or the host is gone. Surface that instead of spinning on "Joining…" forever.
const notFound = ref(false)
const timer = setTimeout(() => {
  if (!room.meta.value) notFound.value = true
}, 8000)
watch(
  () => room.meta.value,
  (m) => {
    if (m) {
      notFound.value = false
      clearTimeout(timer)
    }
  },
)
onScopeDispose(() => {
  clearTimeout(timer)
  relay.close() // close the socket + stop the reconnect supervisor on unmount
})
</script>

<template>
  <PhoneShell>
    <template #banner>
      <div v-if="room.reconnecting.value" class="banner recon">
        Reconnecting… your answers are safe.
      </div>
      <div v-else-if="hostGone" class="banner recon">
        The host's screen went away. Waiting for them to come back…
      </div>
      <div v-else-if="room.error.value" class="banner err">{{ room.error.value }}</div>
    </template>
    <template #top>
      <BirthdayPlayerIdentity v-if="birthdayBoard" :id="room.me.value.id" :name="room.me.value.name" :size="34" />
      <span v-else class="who"><Avatar :name="name" :id="room.me.value.id" :size="34" /> <span class="who-name">{{ name }}</span></span>
      <span class="conn mono" :class="{ live: room.connected.value }">
        {{ room.connected.value ? 'live' : '…' }}
      </span>
    </template>
    <template v-if="birthdayBoard">
      <BirthdayCharacterPicker v-if="characters.showPicker.value && characters.state.value" :key="birthdayBoard.sessionId"
        :choices="characters.state.value.choices" :assignments="characters.state.value.assignments" :players="room.players.value"
        :player-id="room.me.value.id" :disabled="!characters.canChoose.value" :waiting="!!characters.pending.value"
        :error="characters.error.value" @confirm="characters.choose" />
      <div v-else-if="!characters.state.value" class="loading" role="status">Die Gameshow wird geladen …</div>
      <section v-else-if="!birthdayHasStarted(birthdayBoard)" class="phone-lobby">
        <h1>Gameshow-Lobby</h1>
        <BirthdayPlayerIdentity :id="room.me.value.id" :name="room.me.value.name" :size="96" />
        <p role="status">Du bist bereit. Warte, bis der Moderator die Gameshow startet.</p>
        <button v-if="characters.state.value.choices.length && !characters.state.value.locked" type="button" class="btn btn-ghost"
          @click="characters.editing.value = true">Charakter wechseln</button>
      </section>
      <BirthdayBoard v-else-if="!birthdayBoard.active" :state="birthdayBoard" :player-id="room.me.value.id" />
      <SessionGameSurface v-else-if="plugin && boardRunReady" :key="birthdayBoard.active.runId" :plugin="plugin" :view="PlayerView" :execution-id="birthdayBoard.active.runId" />
      <div v-else class="loading">Der Host bereitet das Feld vor …</div>
    </template>
    <component :is="PlayerView" v-else-if="plugin" :plugin="plugin" />
    <div v-else-if="notFound" class="loading deadroom">
      <h2>Can't find room {{ code }}</h2>
      <p>Double-check the code with the host, or the room may have ended.</p>
      <NuxtLink to="/" class="btn btn-primary">Back to start</NuxtLink>
    </div>
    <div v-else class="loading">Joining room {{ code }}…</div>
  </PhoneShell>
</template>

<style scoped>
.phone-lobby { display:grid; justify-items:center; gap:16px; padding:24px 12px; text-align:center }
.phone-lobby h1,.phone-lobby p { margin:0 }
.who {
  display: flex;
  align-items: center;
  gap: 9px;
  font-weight: 800;
  min-width: 0;
}
.who-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.conn {
  font-size: 12px;
  color: var(--mute);
}
.conn.live {
  color: var(--c5);
}
.loading {
  text-align: center;
  color: var(--ink-soft);
  padding: 40px 0;
}
.deadroom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.deadroom h2 {
  font-size: 24px;
  font-weight: 800;
  color: var(--ink);
}
.deadroom p {
  max-width: 30ch;
  line-height: 1.45;
}
.deadroom .btn {
  margin-top: 8px;
}
.banner {
  margin: -22px -22px 0;
  padding: 10px 16px;
  text-align: center;
  font-weight: 700;
  font-size: 14px;
  border-bottom: var(--bd) solid var(--line);
}
.banner.recon {
  background: var(--c1);
  color: var(--ink);
}
.banner.err {
  background: var(--primary);
  color: var(--primary-ink);
}
</style>
