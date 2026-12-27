<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { BirthdayPlayerIdentity } from '@doot-games/ui'
import MapAttackMap, { type DisplayPin, type MapLine } from './MapAttackMap.vue'
import { formatMapDistance, mapAttackMatches, type MapAttackPublic, type MapAttackReveal } from './logic'

const props = defineProps<{ content: MapAttackPublic; result: MapAttackReveal; playerId?: string }>()
const selected = ref('')
const showPlayerPins = ref(!!props.playerId)
let revealTimer: ReturnType<typeof setTimeout> | undefined
onMounted(() => { revealTimer = setTimeout(() => { showPlayerPins.value = true }, 650) })
onUnmounted(() => clearTimeout(revealTimer))
const findAll = computed(() => props.content.mode === 'find-all')
const ranking = computed(() => props.playerId ? props.result.rankings.filter(row => row.id === props.playerId) : props.result.rankings)
const activePlayer = computed(() => ranking.value.find(row => row.id === (props.playerId ?? selected.value)))
// Distances used for ranking are on the host's score rows. Rebuild only the
// visible connection lines from the published coordinates to keep reveals small.
const shown = computed(() => {
  const rows = activePlayer.value ? [activePlayer.value] : findAll.value || !showPlayerPins.value ? [] : ranking.value
  return rows.map(row => ({ ...row, matches: mapAttackMatches(props.content, props.result.solution, row.pins) }))
})
const activeMatches = computed(() => activePlayer.value ? shown.value[0]?.matches ?? [] : [])
const markerNumber = (id: string) => props.result.rankings.findIndex(row => row.id === id) + 1
function color(id: string) {
  const hue = ((markerNumber(id) - 1) * 137.5 + 32) % 300
  return `hsl(${hue < 130 ? hue : hue + 55} 88% 68%)`
}
const pins = computed<DisplayPin[]>(() => [
  ...props.result.solution.map((pin, i) => {
    const missed = findAll.value && activePlayer.value && !activeMatches.value.some(match => match.location === i)
    return {
      ...pin, target: !findAll.value, label: `${pin.name || `Standort ${i + 1}`}${missed ? ' · nicht gefunden' : ''}`,
      number: missed ? '×' : `✓${findAll.value ? i + 1 : ''}`, color: missed ? '#c1cbd2' : '#60e6d3',
    }
  }),
  ...shown.value.flatMap(row => row.pins.map((pin, i) => {
    const match = row.matches.find(item => item.pin === i)
    return {
      ...pin, label: `${row.name} · Pin ${i + 1} · ${match ? formatMapDistance(match.distance) : 'nicht gewertet'}`,
      number: findAll.value ? i + 1 : markerNumber(row.id),
      color: findAll.value ? match ? '#80ed9f' : '#ff858b' : color(row.id),
      ...(i === 0 ? { badge: { id: row.id, name: row.name, points: row.points } } : {}),
    }
  })),
])
const lines = computed<MapLine[]>(() => shown.value.flatMap(row => row.matches.map(match => ({
  from: row.pins[match.pin]!, to: props.result.solution[match.location]!,
  color: findAll.value ? '#14704b' : color(row.id), label: formatMapDistance(match.distance),
}))))
const missedLocations = computed(() => activePlayer.value && findAll.value ? props.result.solution.flatMap((location, i) =>
  activeMatches.value.some(match => match.location === i) ? [] : [location.name || `Standort ${i + 1}`]) : [])
</script>

<template>
  <div class="map-reveal" :class="{ 'personal-reveal': playerId }">
    <div class="reveal-map">
      <MapAttackMap :start="content.start" :style="content.style" :pins="pins" :lines="lines" fit
        :radius="findAll ? content.radius : undefined" :circle-centers="result.solution" label="Karte mit der Auflösung">
        <template #badge="{ badge }">
          <div class="map-result-badge">
            <strong>{{ badge.points }} Punkte</strong>
            <BirthdayPlayerIdentity :id="badge.id" :name="badge.name" size="small" always />
          </div>
        </template>
      </MapAttackMap>
      <p class="map-legend">✓ Lösung<span v-if="findAll"> · Grün: Treffer · Rot: ohne Wertung · × offen</span></p>
    </div>
    <section class="reveal-ranking" :aria-label="playerId ? 'Dein Ergebnis' : 'Rangliste'">
      <h3>{{ playerId ? 'Dein Ergebnis' : 'Rangliste' }}</h3>
      <button v-if="!playerId && selected" type="button" class="overview" @click="selected = ''">Gesamtübersicht</button>
      <ol v-if="ranking.length">
        <li v-for="row in ranking" :key="row.id" :class="{ winner: row.rank === 1 }">
          <component :is="playerId ? 'div' : 'button'" v-bind="playerId ? {} : { type: 'button', 'aria-pressed': activePlayer?.id === row.id }"
            class="ranking-row" @click="selected = selected === row.id ? '' : row.id">
            <strong><i v-if="!findAll" :style="{ background: color(row.id) }" :aria-label="`Pin ${markerNumber(row.id)}`">{{ markerNumber(row.id) }}</i>
              <BirthdayPlayerIdentity :id="row.id" :name="row.name" :place="row.rank" :size="row.rank === 1 ? 'medium' : 'small'" always />
            </strong>
            <b>{{ row.points }} Punkte</b>
            <small v-if="findAll">{{ row.hits }}/{{ content.pinCount }} Treffer<span v-if="row.hits"> · ∑ {{ formatMapDistance(row.totalDistance) }}</span></small>
            <small v-else>{{ row.distance === null ? 'Kein Pin gesetzt' : formatMapDistance(row.distance) }}</small>
            <small>{{ row.missingPins }} fehlend · {{ row.unscoredPins }} ohne Wertung</small>
          </component>
        </li>
      </ol>
      <p v-else>Keine gewertete Teilnahme.</p>
      <p v-if="missedLocations.length" class="missed"><strong>Nicht gefunden</strong> {{ missedLocations.join(' · ') }}</p>
      <ul v-if="activeMatches.length && findAll" class="distances">
        <li v-for="match in activeMatches" :key="match.location">
          {{ result.solution[match.location]?.name || `Standort ${match.location + 1}` }} · {{ formatMapDistance(match.distance) }}
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.map-reveal { display:grid; grid-template-columns:minmax(0, 1fr) minmax(245px, 30%); gap:14px; min-width:0 }
.reveal-map,.reveal-ranking { min-width:0 }
.reveal-ranking { max-height:calc(var(--map-attack-height, 52vh) + 60px); overflow:auto; padding:2px 6px 6px 2px }
h3 { margin:0 0 8px; font-size:clamp(1.15rem, 2.2vw, 1.8rem) }
ol { list-style:none; padding:0; margin:0; display:grid; gap:6px }
.ranking-row,.overview { width:100%; min-width:0; border:1px solid #57687a; border-radius:8px; background:#1b2936; color:#f1f5fb; text-align:left; font:inherit; padding:8px }
.overview { margin-bottom:6px }
button { cursor:pointer }
.ranking-row { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:start; gap:2px 8px; overflow-wrap:anywhere }
.ranking-row[aria-pressed="true"] { border-color:#79ebd8; box-shadow:inset 0 0 0 1px #79ebd8 }
.winner .ranking-row { background:#344027; border-color:#d6e689 }
.ranking-row small { grid-column:1 / -1; color:#d5dee9 }
.map-result-badge { display:grid; gap:4px; background:#13202c; color:#f4f8fc; border:1px solid #e1eaf2; border-radius:8px; padding:6px; box-shadow:0 2px 6px #0008; font:750 1rem/1.12 system-ui,sans-serif; text-align:left }
.map-result-badge > strong { color:#ffe19b; font-size:1.04rem }
.map-result-badge :deep(.identity-name) { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden }
i { display:inline-grid; place-items:center; width:1.55em; height:1.55em; border-radius:50%; margin-right:6px; color:#152825; font-size:.82em; font-style:normal }
.map-reveal:not(.personal-reveal) .ranking-row { font-size:clamp(.95rem, 1.1vw, 1.25rem) }
.map-legend,.missed,.distances { font-size:.86rem; margin:.4em 0; overflow-wrap:anywhere }
.personal-reveal { grid-template-columns:minmax(0,1fr) }
.personal-reveal .reveal-ranking { max-height:none }
@media(max-width:700px) { .map-reveal { grid-template-columns:minmax(0,1fr) } .reveal-ranking { max-height:none } }
</style>
