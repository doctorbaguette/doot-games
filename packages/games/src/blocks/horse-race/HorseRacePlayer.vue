<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'
import { horseRaceChannel, horses, isSuit, multiplier, partyStake, raceResults, safeStake, type HorseRaceContent } from './race'
import HorseRaceResult from './HorseRaceResult.vue'

const props = defineProps<{ content: HorseRaceContent }>()
const room = injectDootRoom()
const race = computed(() => props.content.races?.at(-1))
const id = computed(() => room.me.value.id)
const player = computed(() => race.value?.players.find(player => id.value === player.id))
const saved = computed(() => race.value?.bets.find(bet => id.value === bet.id))
const partySaved = computed(() => race.value?.partyBets.find(bet => id.value === bet.id))
const result = computed(() => race.value && raceResults(race.value).find(row => row.id === id.value))
const pick = ref('')
const stake = ref<number | ''>(0)
const partyPick = ref('')
const partyAmount = ref<number | ''>(0)
const participation = ref<'in' | 'out'>('out')
const limit = computed(() => safeStake(player.value?.balance ?? 0, race.value?.number ?? 1))
const validPoints = computed(() => typeof stake.value === 'number' && Number.isSafeInteger(stake.value)
  && stake.value >= 0 && stake.value <= limit.value && isSuit(pick.value))
const validParty = computed(() => isSuit(partyPick.value) && partyStake.safeParse(partyAmount.value).success)
const partyMessage = ref(false)

watch([() => race.value?.window, id], () => {
  pick.value = saved.value?.pick ?? ''
  stake.value = saved.value?.stake ?? 0
  partyPick.value = partySaved.value?.pick ?? ''
  partyAmount.value = partySaved.value?.stake ?? 0
  participation.value = partySaved.value ? 'in' : 'out'
  partyMessage.value = false
}, { immediate: true })
function confirmPoints() {
  const current = race.value
  if (!current || current.phase !== 'open' || !player.value || !validPoints.value || !room.connected.value || typeof stake.value !== 'number') return
  room.publishExtra(horseRaceChannel(room.round.value.index, current.window, id.value, 'points'),
    { kind: 'points', wager: { pick: pick.value, stake: stake.value } })
}
function confirmParty(optOut = false) {
  const current = race.value
  if (!current || !player.value || !room.connected.value || !props.content.partyEnabled) return
  if (!optOut && (current.phase !== 'open' || !validParty.value || typeof partyAmount.value !== 'number')) return
  const wager = optOut ? null : { pick: partyPick.value, stake: Number(partyAmount.value) }
  room.publishExtra(horseRaceChannel(room.round.value.index, current.window, id.value, 'party'), { kind: 'party', wager })
  participation.value = optOut ? 'out' : 'in'
  partyMessage.value = true
}
</script>

<template>
  <section class="horse-phone" aria-label="Pferderennen">
    <p v-if="!race">Die Regie öffnet gleich die Wettphase.</p>
    <template v-else>
      <h2>Rennen {{ race.number }} von 3</h2>
      <p v-if="race.number === 3"><strong>Doppelter Gewinnbonus</strong></p>
      <p v-if="!player && race.phase === 'open'">Du kannst ab dem nächsten Rennen wetten.</p>
      <form v-if="player && race.phase === 'open'" @submit.prevent="confirmPoints">
        <h3>Gameshow-Punkte</h3>
        <p>Verfügbar: {{ player.balance }} Punkte</p>
        <label>Ass für die Punktewette
          <select v-model="pick"><option value="" disabled>Ass auswählen</option><option v-for="horse in horses" :key="horse.id" :value="horse.id">{{ horse.symbol }} {{ horse.name }}</option></select>
        </label>
        <label>Punkteeinsatz<input v-model.number="stake" type="number" inputmode="numeric" min="0" :max="limit" step="1" required /></label>
        <p v-if="validPoints">Möglicher Gewinn +{{ Number(stake) * multiplier(race.number) }} · möglicher Verlust −{{ stake }}</p>
        <button class="btn btn-primary" :disabled="!validPoints || !room.connected.value">Punktewette bestätigen</button>
        <p v-if="saved" role="status">Bestätigt: {{ horses.find(horse => horse.id === saved?.pick)?.name }}, {{ saved.stake }} Punkte</p>
      </form>
      <p v-if="race.phase === 'closed'" role="status">Das Rennen findet am Tisch statt. Du kannst dein Handy weglegen.</p>
      <template v-if="result">
        <p>Gewinner-Ass: {{ horses.find(horse => horse.id === race?.winner)?.name }}</p>
        <HorseRaceResult :result="result" :party-enabled="content.partyEnabled" :settled="race.phase === 'settled'" />
      </template>
      <section v-if="content.partyEnabled && player" class="party-wager">
        <h3>Freiwillige Partywette</h3>
        <p>Alkoholfreie Teilnahme ist möglich. Du kannst jederzeit aussteigen und am Tisch jede Aufgabe oder jeden Schluck ablehnen.</p>
        <template v-if="race.phase === 'open'">
          <div class="party-options">
            <button type="button" class="btn" :aria-pressed="participation === 'in'" @click="participation = 'in'">Ich nehme teil</button>
            <button type="button" class="btn" :aria-pressed="participation === 'out'" @click="confirmParty(true)">Ich trinke nicht</button>
          </div>
          <form v-if="participation === 'in'" @submit.prevent="confirmParty()">
            <label>Ass für die Partywette
              <select v-model="partyPick"><option value="" disabled>Ass auswählen</option><option v-for="horse in horses" :key="horse.id" :value="horse.id">{{ horse.symbol }} {{ horse.name }}</option></select>
            </label>
            <label>Freiwilliger Schluckeinsatz<input v-model.number="partyAmount" type="number" min="0" max="10" step="1" required /></label>
            <button class="btn" :disabled="!validParty || !room.connected.value">Partywette bestätigen</button>
          </form>
        </template>
        <button v-else-if="partySaved" type="button" class="btn" @click="confirmParty(true)">Aus der Schluckwette aussteigen</button>
        <p v-if="partySaved || partyMessage" role="status">{{ partySaved ? `Teilnahme bestätigt · Einsatz: ${partySaved.stake}` : 'Keine Teilnahme' }}</p>
      </section>
    </template>
  </section>
</template>

<style scoped>
.horse-phone { color:#fff4d0; background:#141c40; padding:16px; border-radius:16px; display:grid; gap:12px }
h2,h3,p { margin:0 }
form,.party-wager,label { display:grid; gap:8px }
.party-wager,form { background:#fff0c7; color:#241700; border-radius:12px; padding:12px }
.party-wager form { padding:0 }
.party-options { display:flex; flex-wrap:wrap; gap:6px }
.party-options button[aria-pressed=true] { outline:2px solid #7d5000 }
select,input { width:100%; min-height:44px; padding:5px 8px; color:#241700; background:#fffbef; border:1px solid #7d5000; border-radius:8px }
</style>
