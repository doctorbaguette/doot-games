<script setup lang="ts">
import { computed } from 'vue'
import { BirthdayPlayerIdentity } from '@doot-games/ui'
import { horses, raceResults, type HorseRaceContent } from './race'
import HorseRaceResult from './HorseRaceResult.vue'

const props = defineProps<{ content: HorseRaceContent }>()
const race = computed(() => props.content.races?.at(-1))
const results = computed(() => race.value ? raceResults(race.value) : [])
const status = computed(() => race.value && {
  open: 'Wettphase offen', closed: 'Das Rennen läuft am Tisch',
  reveal: 'Vorläufiges Ergebnis', settled: 'Punkte verrechnet',
}[race.value.phase])
</script>

<template>
  <section class="horse-stage" aria-label="Pferderennen">
    <p v-if="!race" role="status">Die Regie öffnet gleich die Wettphase.</p>
    <template v-else>
      <header><h2>Rennen {{ race.number }} von 3</h2><p>{{ status }}</p><strong v-if="race.number === 3">Doppelter Gewinnbonus</strong></header>
      <div class="horse-lanes">
        <section v-for="horse in horses" :key="horse.id" class="horse-lane" :class="{ winner: race.winner === horse.id, red: ['herz', 'karo'].includes(horse.id) }">
          <h3><span class="horse-ace" aria-hidden="true"><b>A</b>{{ horse.symbol }}</span>{{ horse.name }}<small v-if="race.winner === horse.id">Gewinner-Ass</small></h3>
          <ul>
            <li v-for="player in race.players.filter(player => race?.bets.some(bet => bet.id === player.id && bet.pick === horse.id))" :key="player.id">
              <BirthdayPlayerIdentity :id="player.id" :name="player.name" size="small" />
              <strong v-if="race.phase !== 'open'">{{ race.bets.find(bet => bet.id === player.id)?.stake }} Punkte</strong>
            </li>
          </ul>
        </section>
      </div>
      <ul v-if="results.length" :key="`${race.window}:${race.winner}`" class="horse-results" aria-label="Rennergebnisse">
        <li v-for="row in results" :key="row.id">
          <BirthdayPlayerIdentity :id="row.id" :name="row.name" size="small" />
          <HorseRaceResult :result="row" :party-enabled="content.partyEnabled" :settled="race.phase === 'settled'" />
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.horse-stage { color:#fff4d0; background:#141c40; padding:clamp(10px,2vw,28px); border-radius:20px; display:grid; gap:14px }
header { display:flex; flex-wrap:wrap; align-items:center; gap:8px 20px }
header h2, header p, h3 { margin:0 }
header strong { color:#241500; background:#ffd36c; border-radius:99px; padding:5px 12px }
.horse-lanes { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:clamp(4px,1vw,14px) }
.horse-lane { color:#211705; background:linear-gradient(#fff0ba,#f5b949); border:2px solid #ffdb86; border-radius:16px; padding:clamp(4px,1vw,14px); min-width:0 }
.horse-lane h3 { display:grid; text-align:center; font-weight:900 }
.horse-ace { position:relative; font-size:clamp(2rem,7vw,6rem); line-height:1 }
.horse-ace b { position:absolute; inset:0 auto auto 0; font-size:.32em }
.red .horse-ace { color:#a51e26 }
.horse-lane.winner { outline:3px solid #fff4bb; background:#ffdf72 }
.horse-lane ul, .horse-results { list-style:none; margin:0; padding:0; display:grid; gap:6px }
.horse-lane li { min-width:0; display:grid; gap:2px; overflow-wrap:anywhere; font-size:.85em }
.horse-results { grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr)) }
.horse-results li { background:#fff0c7; color:#241700; border-radius:12px; padding:8px 12px; animation:horse-reveal .38s ease-out both }
@keyframes horse-reveal { from { opacity:0; transform:translateY(8px) } }
@media(prefers-reduced-motion:reduce) { .horse-results li { animation:none } }
</style>
