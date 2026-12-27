<script setup lang="ts">
import type { raceResults } from './race'
defineProps<{ result: ReturnType<typeof raceResults>[number]; partyEnabled: boolean; settled: boolean }>()
</script>

<template>
  <div class="race-result">
    <strong v-if="result.won">Richtig getippt</strong>
    <span v-if="result.points > 0" class="gain">+{{ result.points }} Gameshow-Punkte</span>
    <span v-else-if="result.points < 0" class="loss">−{{ -result.points }} Gameshow-Punkte</span>
    <span v-else>0 Gameshow-Punkte</span>
    <strong>{{ settled ? 'Gesamt' : 'Vorläufig gesamt' }}: {{ result.total }} Punkte</strong>
    <template v-if="partyEnabled">
      <span v-if="result.party === null">Keine Teilnahme an der Schluckwette</span>
      <template v-else>
        <span>{{ result.party.lost }} Schlucke Einsatz verloren</span>
        <span>{{ result.party.distribute }} Schlucke zum freiwilligen Verteilen</span>
      </template>
    </template>
  </div>
</template>

<style scoped>
.race-result { display:grid; gap:3px; background:#fff0c7; color:#241700; border-radius:10px; padding:8px; line-height:1.35 }
.gain { color:#216035; font-weight:800 }
.loss { color:#a32622; font-weight:800 }
</style>
