<script setup lang="ts">
import { createClaspRelay } from '@doot-games/engine'
import { provideDootRoom, useDootRoom } from '@doot-games/engine/vue'
import { GamePresentation, getPlugin } from '@doot-games/games'
import { boardCells } from '@doot-games/sdk'
import { QrCode } from '@doot-games/ui'
import { computed, onScopeDispose } from 'vue'
import { birthdayHasStarted } from '../utils/birthdayBoard'

const props = defineProps<{ code: string }>()
const runtime = useRuntimeConfig()
const relay = createClaspRelay(runtime.public.relayUrl as string, { name: 'doot-presentation' }, { assets: createEphemeralAssets(props.code) })
const room = useDootRoom({ relay, room: props.code, role: 'presentation' })
provideDootRoom(room)
onScopeDispose(() => relay.close())
const board = useBirthdayBoard(room)
const characters = useBirthdayCharacterState(room, board)
const active = computed(() => board.value?.active)
const activeField = computed(() => board.value?.board && boardCells(board.value.board).find(cell => cell.id === active.value?.cellId))
const plugin = computed(() => {
  const meta = room.meta.value
  return active.value && meta?.sessionRunId === active.value.runId && room.config.value ? getPlugin(meta.pluginId) : undefined
})
const joinUrl = `${window.location.origin}/play/${props.code}`
</script>

<template>
  <main class="birthday-desktop birthday-presentation">
    <div v-if="!room.connected.value || (board && room.ready.value && !room.hostPresent.value)" class="connection" role="status">
      {{ board ? 'Warte auf die Verbindung zur Regiezentrale …' : 'Verbindung zur Regiezentrale wird aufgebaut …' }}
    </div>
    <div v-if="board && !birthdayHasStarted(board)" class="presentation-lobby">
      <BirthdayLobby :players="room.players.value" :state="characters" large />
      <div class="join-ticket">
        <a :href="joinUrl" target="_blank" rel="noopener" aria-label="Mitspielen per QR-Code">
          <QrCode :value="joinUrl" :size="224" />
        </a>
        <div><p>Raumcode</p><strong class="mono">{{ code }}</strong></div>
      </div>
    </div>
    <BirthdayBoard v-else-if="board && !active" :state="board" presentation />
    <SessionGameSurface v-else-if="active && plugin" :key="active.runId" :plugin="plugin" :view="GamePresentation"
      :execution-id="active.runId" :birthday-state="board ?? undefined" :title="activeField?.label" />
    <p v-else class="waiting" role="status">{{ active ? 'Das Spiel wird vorbereitet …' : `Warte auf die Gameshow in Raum ${code} …` }}</p>
  </main>
</template>

<style scoped>
.birthday-presentation {
  min-height:100dvh; padding:clamp(16px,2.1vw,42px); box-sizing:border-box;
}
.presentation-lobby { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,300px); align-items:start; gap:clamp(16px,2vw,40px) }
.presentation-lobby :deep(.birthday-lobby) { margin:0 }
.join-ticket { display:grid; justify-items:center; gap:14px; text-align:center; padding:20px; background:var(--surface); border:1px solid var(--line); border-radius:12px }
.join-ticket a { display:block; max-width:100% }
.join-ticket :deep(.qr) { display:block; max-width:100%; height:auto; box-sizing:border-box }
.join-ticket p { margin:0; color:var(--ink-soft) }
.join-ticket strong { font-size:clamp(28px,3vw,54px); letter-spacing:.12em }
.connection { padding:8px; background:#382d1a; text-align:center; border-radius:6px; margin-bottom:12px }
.waiting { margin:22vh auto; text-align:center; font-size:clamp(20px,3vw,54px) }
@media(max-width:600px) { .presentation-lobby { grid-template-columns:minmax(0,1fr) } }
</style>
<style src="../assets/birthday-desktop.css"></style>
