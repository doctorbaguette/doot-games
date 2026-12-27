<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import type { RoundState } from '@doot-games/engine'
import { MapAttackHostView, MapAttackPlayView, rankMapAttack, type MapAttackPublic } from '@doot-games/games'
import { defaultMapAttackSettings, type MapAttackLocation } from '@doot-games/sdk'
import { BIRTHDAY_IDENTITIES, PhoneShell } from '@doot-games/ui'
import { demoCharacters } from '../../utils/birthdayAvatarPreview'

if (!import.meta.dev) throw createError({ statusCode: 404 })
definePageMeta({ layout: false })
const route = useRoute()
const mode = ref<MapAttackPublic['mode']>(route.query.mode === 'find-all' ? 'find-all' : 'pinpoint')
const screen = ref(route.query.view === 'host' ? 'host' : 'phone')
const startArea = ref(route.query.start === 'germany' ? 'germany' : 'city')
const state = ref<RoundState>(route.query.phase === 'reveal' ? 'reveal' : 'open')
const phone = ref<{ pins: { lng: number; lat: number }[]; confirmed: boolean }>({ pins: [], confirmed: false })
const example: MapAttackLocation[] = [
  { lng: 11.07587, lat: 49.45781, name: 'Kaiserburg' },
  { lng: 11.07712, lat: 49.45463, name: 'Hauptmarkt' },
  { lng: 11.07792, lat: 49.45051, name: 'Lorenzkirche' },
  { lng: 11.08304, lat: 49.44599, name: 'Hauptbahnhof' },
  { lng: 11.06602, lat: 49.45236, name: 'Weißer Turm' },
  { lng: 11.06933, lat: 49.44833, name: 'Opernhaus' },
  { lng: 11.08596, lat: 49.45320, name: 'Wöhrder Wiese' },
  { lng: 11.06286, lat: 49.44685, name: 'Plärrer' },
]
const players = [{ id: 'mika', name: 'Mika' }, { id: 'lea', name: 'Lea' }, { id: 'sam', name: 'Sam' }]
provide(BIRTHDAY_IDENTITIES, computed(() => new Map(players.map((player, index) => [player.id, demoCharacters[index]!]))))
const solution = computed(() => mode.value === 'find-all' ? example : example.slice(0, 1))
const content = computed<MapAttackPublic>(() => ({
  ...defaultMapAttackSettings(), mode: mode.value, image: '', maxPoints: 500, pinCount: solution.value.length,
  start: startArea.value === 'germany' ? { lng: 10.45, lat: 51.15, zoom: 4.3 } : { lng: 11.074, lat: 49.4518, zoom: 13 },
  prompt: mode.value === 'find-all' ? 'Finde acht bekannte Orte in Nürnbergs Innenstadt.' : 'Wo steht die Nürnberger Kaiserburg?',
}))
const simulated = computed(() => new Map(players.map((player, i) => [player.id, {
  pins: solution.value.slice(0, i === 2 ? Math.max(0, solution.value.length - 2) : undefined).map(({ lng, lat }, j) =>
    ({ lng: lng + .0007 * (i + 1), lat: lat + (i && j % 3 === 0 ? .0022 : .00035) })),
  confirmed: i !== 2,
}])))
const ranking = computed(() => rankMapAttack(content.value, solution.value, players, simulated.value))
const progress = computed(() => players.map(player => ({
  ...player, count: simulated.value.get(player.id)!.pins.length, confirmed: simulated.value.get(player.id)!.confirmed,
})))
watch(mode, () => { phone.value = { pins: [], confirmed: false } })
function sample() {
  phone.value = { ...simulated.value.get('lea')!, confirmed: false }
}
</script>

<template>
  <div class="map-preview">
    <nav aria-label="Entwicklervorschau">
      <label>Variante <select v-model="mode"><option value="pinpoint">PINPOINT</option><option value="find-all">FIND THEM ALL</option></select></label>
      <label>Ansicht <select v-model="screen"><option value="phone">Smartphone</option><option value="host">Host</option></select></label>
      <label>Phase <select v-model="state"><option value="ready">Bereit</option><option value="open">Eingabe</option><option value="locked">Gesperrt</option><option value="reveal">Auflösung</option></select></label>
      <label>Startansicht <select v-model="startArea"><option value="city">Nürnberg</option><option value="germany">Deutschland</option></select></label>
      <button v-if="screen === 'phone' && state === 'open'" type="button" @click="sample">Beispiel-Pins setzen</button>
    </nav>
    <PhoneShell v-if="screen === 'phone'">
      <MapAttackPlayView :key="mode" :content="content" :state="state" :remaining="87" :input="phone"
        :reveal="state === 'reveal' ? ranking : undefined" player-id="lea" @submit="phone = $event" />
    </PhoneShell>
    <MapAttackHostView v-else :key="mode" :content="content" :state="state" :remaining="87" :progress="progress"
      :reveal="state === 'reveal' ? ranking : undefined" :can-open="state === 'ready'" :can-lock="state === 'open'" :can-reveal="state === 'locked'"
      @open="state = 'open'" @lock="state = 'locked'" @reveal="state = 'reveal'" />
  </div>
</template>

<style scoped>
.map-preview { min-height:100dvh; padding:8px; background:#0d1620; color:#f1f5fb; font-family:system-ui,sans-serif }
nav { display:flex; flex-wrap:wrap; align-items:center; gap:5px 12px; padding:4px 6px }
nav label { display:flex; gap:4px; align-items:center; font-size:.82rem }
nav select,nav button { font:inherit; background:#203040; color:#f1f5fb; border:1px solid #53627a; border-radius:5px; padding:5px; min-height:32px }
@media(max-width:420px) {
  nav { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:5px 8px }
  nav label { flex-direction:column; align-items:stretch; min-width:0 }
  nav button { align-self:end }
}
</style>
