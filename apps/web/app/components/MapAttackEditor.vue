<script setup lang="ts">
import { computed, ref } from 'vue'
import { MapAttackMap } from '@doot-games/games'
import {
  boardMapAttackSchema, defaultMapAttackSettings, MAP_ATTACK_MAX_LAT, MAP_ATTACK_MAX_LOCATIONS,
  mapAttackBoundsSchema, mapAttackSettingsSchema, type BoardMapAttack, type MapAttackLocation,
} from '@doot-games/sdk'

const config = defineModel<BoardMapAttack>({ required: true })
const map = ref<InstanceType<typeof MapAttackMap>>()
const showRadius = ref(true)
const limit = computed(() => config.value.mode === 'pinpoint' ? 1 : MAP_ATTACK_MAX_LOCATIONS)
const validStart = computed(() => {
  const parsed = mapAttackSettingsSchema.shape.start.safeParse(config.value.start)
  return parsed.success ? parsed.data : defaultMapAttackSettings().start
})
const validBounds = computed(() => {
  const parsed = mapAttackBoundsSchema.safeParse(config.value.bounds)
  return parsed.success ? parsed.data : undefined
})
const errors = computed(() => {
  const parsed = boardMapAttackSchema.safeParse(config.value)
  return parsed.success ? [] : parsed.error.issues.map(issue => issue.message)
})
const boundsFields = [
  { key: 'west', label: 'West', max: 180 }, { key: 'east', label: 'Ost', max: 180 },
  { key: 'south', label: 'Süd', max: MAP_ATTACK_MAX_LAT }, { key: 'north', label: 'Nord', max: MAP_ATTACK_MAX_LAT },
] as const
function setBounds() {
  const view = map.value?.viewportBounds()
  if (view && mapAttackBoundsSchema.safeParse(view).success) {
    config.value.bounds = view
    return
  }
  const { lng, lat } = validStart.value
  config.value.bounds = { west: Math.max(-180, lng - .05), east: Math.min(180, lng + .05),
    south: Math.max(-MAP_ATTACK_MAX_LAT, lat - .04), north: Math.min(MAP_ATTACK_MAX_LAT, lat + .04) }
}
function setStart() {
  const view = map.value?.view()
  if (view) config.value.start = view
}
function addCoordinates() {
  if (config.value.solution.length >= limit.value) return
  const { lng, lat } = map.value?.view() ?? validStart.value
  config.value.solution = [...config.value.solution, { lng, lat }]
}
function changeLocation(index: number, patch: Partial<MapAttackLocation>) {
  config.value.solution = config.value.solution.map((item, i) => i === index ? { ...item, ...patch } : item)
}
function changeCoordinate(event: Event, index: number, axis: 'lat' | 'lng') {
  const field = event.target as HTMLInputElement
  if (field.validity.valid) changeLocation(index, { [axis]: field.valueAsNumber })
}
</script>

<template>
  <div class="map-editor">
    <label>Spieltitel<input v-model="config.title" maxlength="120" required /></label>
    <label>Aufgabenstellung<textarea v-model="config.prompt" rows="3" maxlength="2000" required /></label>
    <label>Beschreibung (optional)<textarea v-model="config.description" rows="2" maxlength="2000" /></label>
    <p>Hinweisbild (optional)</p>
    <BoardMediaPicker v-model="config.imageId" />
    <label>Spielvariante<select v-model="config.mode"><option value="pinpoint">PINPOINT</option><option value="find-all">FIND THEM ALL</option></select></label>
    <label>Zeitlimit in Sekunden<input v-model.number="config.timer" type="number" min="5" max="600" required /></label>
    <div v-if="config.mode === 'pinpoint'" class="coordinates">
      <label>Volle Punkte bis (m)<input v-model.number="config.fullDistance" type="number" min="0" max="20040000" step="any" required /></label>
      <label>Null Punkte ab (m)<input v-model.number="config.zeroDistance" type="number" min="0" max="20040000" step="any" required /></label>
    </div>
    <label v-else>Trefferradius (m)<input v-model.number="config.radius" type="number" min="0" max="20040000" step="any" required /></label>
    <label>Kartenstil<select v-model="config.style"><option value="normal">Straßen- und Ortsnamen</option><option value="unlabeled">Ohne Beschriftungen</option></select></label>
    <h3>Startausschnitt</h3>
    <div class="coordinates">
      <label>Start · Breitengrad<input v-model.number="config.start.lat" type="number" :min="-MAP_ATTACK_MAX_LAT" :max="MAP_ATTACK_MAX_LAT" step="any" required /></label>
      <label>Start · Längengrad<input v-model.number="config.start.lng" type="number" min="-180" max="180" step="any" required /></label>
      <label>Startzoom<input v-model.number="config.start.zoom" type="number" min="0" max="22" step="any" required /></label>
    </div>
    <button type="button" class="btn btn-ghost" @click="setStart">Aktuellen Kartenausschnitt als Startansicht übernehmen</button>
    <div class="coordinates">
      <button type="button" class="btn btn-ghost" @click="config.start = { lng: 11.077, lat: 49.454, zoom: 9.8 }">Nürnberg</button>
      <button type="button" class="btn btn-ghost" @click="config.start = { lng: 10.45, lat: 51.15, zoom: 4.3 }">Deutschland</button>
    </div>
    <label class="inline"><input type="checkbox" :checked="!!config.bounds" @change="config.bounds ? config.bounds = undefined : setBounds()" /> Spielbereich begrenzen</label>
    <template v-if="config.bounds">
      <div class="coordinates">
        <label v-for="{ key, label, max } in boundsFields" :key="key">{{ label }} <input v-model.number="config.bounds[key]" type="number" :min="-max" :max="max" step="any" required /></label>
      </div>
    </template>
    <h3>Lösungsstandorte · {{ config.solution.length }}</h3>
    <p>Setze einen Pin mit einem Tipp auf die Karte. Ziehe ihn zum Verschieben. Tippe einen Pin an, um ihn gezielt zu löschen.</p>
    <label v-if="config.mode === 'find-all'" class="inline"><input v-model="showRadius" type="checkbox" /> Trefferradien anzeigen</label>
    <MapAttackMap ref="map" v-model="config.solution" :start="validStart" :bounds="validBounds" :style="config.style"
      :limit="limit" editable :radius="config.mode === 'find-all' && showRadius && Number.isFinite(config.radius) && config.radius > 0 ? config.radius : undefined"
      :circle-centers="config.solution" label="Karte zum Bearbeiten der Lösung" />
    <button type="button" class="btn btn-ghost" :disabled="config.solution.length >= limit" @click="addCoordinates">Standort per Koordinaten hinzufügen</button>
    <div v-for="(location, index) in config.solution" :key="index" class="location">
      <strong>Standort {{ index + 1 }}</strong>
      <label>Name (optional)<input :value="location.name" maxlength="120" @input="changeLocation(index, { name: ($event.target as HTMLInputElement).value })" /></label>
      <div class="coordinates">
        <label>Breitengrad<input :value="location.lat" type="number" :min="-MAP_ATTACK_MAX_LAT" :max="MAP_ATTACK_MAX_LAT" step="any" required @change="changeCoordinate($event, index, 'lat')" /></label>
        <label>Längengrad<input :value="location.lng" type="number" min="-180" max="180" step="any" required @change="changeCoordinate($event, index, 'lng')" /></label>
      </div>
      <button type="button" class="btn btn-ghost" @click="config.solution = config.solution.filter((_, i) => i !== index)">Standort {{ index + 1 }} löschen</button>
    </div>
    <ul v-if="errors.length" class="errors"><li v-for="(error, i) in errors" :key="i">{{ error }}</li></ul>
  </div>
</template>

<style scoped>
.map-editor { display:grid; gap:9px; min-width:0; --map-attack-height:320px }
h3,p { margin:0 }
label { display:flex; flex-direction:column; gap:4px; min-width:0 }
input,select,textarea { width:100%; min-width:0; box-sizing:border-box; font:inherit; padding:8px; border:1px solid var(--line); border-radius:6px; background:var(--surface); color:var(--ink) }
.coordinates { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px }
.inline { flex-direction:row; align-items:center; gap:8px }
.inline input { width:20px; height:20px }
.btn { min-height:44px; white-space:normal }
.location { display:grid; gap:6px; border:1px solid var(--line); border-radius:8px; padding:8px }
.errors { margin:0; padding-inline-start:20px; color:var(--ink) }
</style>
