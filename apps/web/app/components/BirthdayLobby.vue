<script setup lang="ts">
import { computed } from 'vue'
import { BirthdayPlayerIdentity } from '@doot-games/ui'
import type { BirthdayCharacters } from '../utils/birthdayCharacters'

const props = defineProps<{ players: { id: string; name: string }[]; state?: BirthdayCharacters; host?: boolean; large?: boolean }>()
const emit = defineEmits<{ correct: [playerId: string, characterId: string | null] }>()
const owners = computed(() => new Map(Object.entries(props.state?.assignments ?? {}).flatMap(([player, character]) =>
  character ? [[character, player] as const] : [])))
function ready(playerId: string) {
  return !!props.state && (!props.state.choices.length || Object.hasOwn(props.state.assignments, playerId))
}
</script>

<template>
  <section class="birthday-lobby" :class="{ large }" aria-labelledby="birthday-lobby-title">
    <h2 id="birthday-lobby-title">{{ state?.locked ? 'Spieler' : 'Gameshow-Lobby' }}</h2>
    <p v-if="!state?.locked" class="connection-count" aria-live="polite">{{ players.length }} Teilnehmer verbunden</p>
    <p v-if="!players.length">Warte auf Teilnehmer im Raum.</p>
    <ul v-else class="lobby-people" aria-label="Teilnehmer">
      <li v-for="player in players" :key="player.id">
        <BirthdayPlayerIdentity :id="player.id" :name="player.name" :size="large ? 72 : undefined" />
        <small v-if="!state?.locked" class="presence" :class="{ ready: ready(player.id) }">{{ ready(player.id) ? 'Bereit' : 'Wählt noch' }}</small>
      </li>
    </ul>
    <details v-if="host && players.length && state?.choices.length">
      <summary>Charakterzuordnung korrigieren</summary>
      <div v-for="player in players" :key="player.id" class="correction">
        <label :for="`fighter-${player.id}`">{{ player.name }}</label>
        <select :id="`fighter-${player.id}`" :value="state.assignments[player.id] ?? ''"
          @change="emit('correct', player.id, ($event.target as HTMLSelectElement).value || null)">
          <option value="">Initialen</option>
          <option v-for="character in state.choices" :key="character.id" :value="character.id"
            :disabled="owners.has(character.id) && owners.get(character.id) !== player.id">{{ character.name }}</option>
        </select>
      </div>
    </details>
  </section>
</template>

<style scoped>
.birthday-lobby { padding:12px; margin-block:8px; border:1px solid var(--line); border-radius:12px; background:var(--surface) }
h2,p { margin:0 }
h2 { font-size:clamp(1.05rem,2vw,1.42rem) }
.lobby-people { display:flex; flex-wrap:wrap; gap:7px; padding:0; margin:9px 0; list-style:none }
.lobby-people li { padding:6px; border-radius:7px; background:var(--surface-2); color:var(--ink); min-width:0; max-width:100%; overflow-wrap:anywhere }
small { display:block }
.presence { color:var(--ink-soft); text-align:end; font-size:.75rem }
.presence.ready { color:var(--ink); font-weight:700 }
.connection-count { margin-top:6px; color:var(--ink-soft) }
.large { padding:clamp(16px,2vw,32px) }
.large h2 { font-size:clamp(1.6rem,3vw,3rem) }
.large .connection-count { font-size:clamp(1rem,1.5vw,1.4rem) }
.large .lobby-people { gap:12px; margin-top:20px }
.large .lobby-people li { padding:10px 14px }
.large .presence { font-size:.95rem; margin-top:6px }
summary { cursor:pointer; padding-block:5px }
.correction { display:flex; align-items:center; gap:8px; margin-block:5px; flex-wrap:wrap }
select { min-width:0; max-width:100%; min-height:40px; font:inherit; color:inherit; background:var(--surface-2); border:1px solid var(--line); border-radius:6px }
</style>
