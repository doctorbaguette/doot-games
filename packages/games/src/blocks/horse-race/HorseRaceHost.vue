<script setup lang="ts">
import { computed, inject, onMounted, onUnmounted, ref, watch } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'
import type { RelayValue } from '@doot-games/engine'
import { BIRTHDAY_POINTS_KEY } from '../external-challenge/globalBetting'
import HorseRacePresentation from './HorseRacePresentation.vue'
import { acceptRaceBet, horseRaceChannel, horses, isSuit, openRace, type HorseRaceContent, type Race } from './race'

const props = defineProps<{ content: HorseRaceContent }>()
const room = injectDootRoom()
const points = inject(BIRTHDAY_POINTS_KEY, null)
const draft = ref('')
const race = computed(() => props.content.races?.at(-1))
const editable = computed(() => room.isHost.value && room.connected.value && room.phase.value === 'active'
  && ['ready', 'open'].includes(room.round.value.state))
watch(() => race.value?.window, () => { draft.value = '' })

function latest() {
  return (room.runtimeContentFor(room.round.value.index) as unknown as HorseRaceContent | undefined) ?? props.content
}
function publish(content: HorseRaceContent) {
  room.host.setRoundContent(content as unknown as RelayValue)
}
function update(expected: Race['phase'][], change: (race: Race) => Race) {
  if (!editable.value) return
  const content = latest()
  const current = content.races?.at(-1)
  if (!current || !expected.includes(current.phase)) return
  const updated = change(current)
  if (updated !== current) publish({ ...content, races: [...content.races!.slice(0, -1), updated] })
}
function start() {
  if (!editable.value) return
  const content = latest()
  const races = content.races ?? []
  const next = openRace(races, crypto.randomUUID(), room.players.value, points?.value ?? {})
  if (next) publish({ ...content, races: [...races, next] })
}
function setPartyEnabled(event: Event) {
  if (!editable.value) return
  const content = latest()
  const partyEnabled = (event.target as HTMLInputElement).checked
  if (partyEnabled && content.races?.length) return
  publish({ ...content, partyEnabled, races: (content.races ?? []).map(race => ({ ...race, partyBets: [] })) })
}
function preview() {
  const winner = draft.value
  if (isSuit(winner)) update(['closed', 'reveal'], current => ({ ...current, winner, phase: 'reveal' }))
}
function finish() {
  if (!editable.value) return
  const races = latest().races ?? []
  if (races.length !== 3 || races.some(race => race.phase !== 'settled')) return
  if (room.host.can('open')) room.host.openVoting()
  if (room.host.can('lock')) room.host.lock()
  if (room.host.can('reveal')) room.host.reveal()
}
let off: (() => void) | undefined
onMounted(() => {
  off = room.onExtra(horseRaceChannel(room.round.value.index, '*', '*', '*'), (value, key) =>
    update(['open', 'closed', 'reveal', 'settled'], current =>
      acceptRaceBet(current, room.round.value.index, key, value, latest().partyEnabled)))
})
onUnmounted(() => off?.())
</script>

<template>
  <HorseRacePresentation :content="content" />
  <div v-if="editable" class="horse-controls" aria-label="Rennregie">
    <label v-if="!race || content.partyEnabled" class="party-toggle">
      <input type="checkbox" :checked="content.partyEnabled" @change="setPartyEnabled" /> Freiwillige Partywette
    </label>
    <p v-if="race?.phase === 'open'" role="status">{{ race.bets.length }} von {{ race.players.length }} Punktewetten bestätigt</p>
    <button v-if="!race || race.phase === 'settled' && race.number < 3" class="btn btn-primary" @click="start">
      {{ race ? 'Nächstes Rennen starten' : 'Wettphase öffnen' }}
    </button>
    <button v-if="race?.phase === 'open'" class="btn btn-primary" @click="update(['open'], current => ({ ...current, phase: 'closed' }))">Wetten schließen</button>
    <template v-if="race?.phase === 'closed' || race?.phase === 'reveal'">
      <label>Gewinner-Ass
        <select v-model="draft">
          <option value="" disabled>Ass auswählen</option>
          <option v-for="horse in horses" :key="horse.id" :value="horse.id">{{ horse.name }}</option>
        </select>
      </label>
      <button class="btn btn-primary" :disabled="!draft || draft === race.winner" @click="preview">
        {{ race.phase === 'closed' ? 'Ergebnis enthüllen' : 'Ergebnis korrigieren' }}
      </button>
      <button v-if="race.phase === 'reveal'" class="btn btn-primary" :disabled="!!draft && draft !== race.winner"
        @click="update(['reveal'], current => ({ ...current, phase: 'settled' }))">Punkte verbindlich verrechnen</button>
    </template>
    <button v-if="race?.phase === 'settled' && race.number === 3" class="btn btn-primary" @click="finish">Pferderennen abschließen</button>
  </div>
</template>

<style scoped>
.horse-controls { display:flex; flex-wrap:wrap; align-items:center; gap:12px; padding:16px }
.horse-controls label { display:grid; gap:4px }
.horse-controls .party-toggle { display:flex; align-items:center }
</style>
