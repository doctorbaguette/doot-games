<script setup lang="ts">
import { computed } from 'vue'
import type { RoundState } from '@doot-games/engine'
import MapAttackMap from './MapAttackMap.vue'
import MapAttackRevealView from './MapAttackReveal.vue'
import { formatMapDistance, type MapAttackInput, type MapAttackPublic, type MapAttackReveal } from './logic'

const props = withDefaults(defineProps<{
  content: MapAttackPublic; input: MapAttackInput; state: RoundState; remaining: number
  reveal?: MapAttackReveal; playerId: string; eligible?: boolean
}>(), { eligible: true })
const emit = defineEmits<{ submit: [MapAttackInput] }>()
const open = computed(() => props.state === 'open' && props.eligible && props.remaining > 0)
</script>

<template>
  <section class="map-play">
    <header>
      <div>
        <h2>{{ content.title }}</h2>
        <p>{{ content.prompt }}</p>
      </div>
      <time v-if="state === 'open'" :class="{ urgent: remaining <= 10 }" aria-label="Verbleibende Sekunden">{{ remaining }} s</time>
    </header>
    <p v-if="content.description" class="description">{{ content.description }}</p>
    <details v-if="content.image"><summary>Hinweisbild anzeigen</summary><img :src="content.image" alt="Bildhinweis zur Kartenaufgabe" /></details>
    <template v-if="state === 'reveal'">
      <MapAttackRevealView v-if="reveal" :content="content" :result="reveal" :player-id="playerId" />
      <p v-else role="status">Die Auflösung wird geladen …</p>
    </template>
    <template v-else>
      <div class="pin-count" role="status">
        <strong>{{ input.pins.length }}/{{ content.pinCount }} Pins</strong>
        <span>{{ content.pinCount - input.pins.length }} frei</span>
        <span v-if="content.mode === 'find-all'">Radius {{ formatMapDistance(content.radius) }}</span>
        <span v-if="input.confirmed">Bestätigt</span>
      </div>
      <MapAttackMap :start="content.start" :bounds="content.bounds" :style="content.style" :model-value="input.pins"
        :limit="content.pinCount" :editable="open && !input.confirmed" label="Karte. Enter setzt einen Pin in der Mitte."
        @update:model-value="pins => emit('submit', { pins: pins.map(({ lng, lat }) => ({ lng, lat })), confirmed: false })" />
      <button v-if="open" class="submit-map" type="button" :disabled="!input.confirmed && input.pins.length !== content.pinCount"
        @click="emit('submit', { pins: input.pins, confirmed: !input.confirmed })">
        {{ input.confirmed ? 'Weiter bearbeiten' : 'Antwort bestätigen' }}
      </button>
      <p v-else class="description" role="status">
        {{ eligible === false ? 'Diese Runde hat bereits begonnen.' : state === 'ready' ? 'Warte auf die Freigabe.' : 'Eingabe beendet. Warte auf die Auflösung.' }}
      </p>
    </template>
  </section>
</template>

<style scoped>
.map-play { --map-attack-height:clamp(240px, 52dvh, 590px); width:100%; min-width:0; display:grid; gap:8px; padding:8px; box-sizing:border-box; border-radius:12px; color:#f2f6fc; background:#121d28; text-align:left; overflow-wrap:anywhere; font-family:system-ui,sans-serif }
header { display:flex; align-items:start; justify-content:space-between; gap:8px }
h2,p { margin:0 }
h2 { font-size:clamp(1.12rem, 4.7vw, 1.6rem); line-height:1.15; font-weight:800 }
header p { font-size:.96rem; line-height:1.28; margin-top:4px }
time { flex:none; padding:4px 8px; border-radius:7px; background:#203746; color:#b0f3e8; font-weight:800; font-variant-numeric:tabular-nums }
time.urgent { color:#ffb0ac }
.pin-count { display:flex; flex-wrap:wrap; align-items:center; gap:3px 9px; font-size:.79rem; color:#d5e0ec }
.pin-count strong { color:#fff }
.description,details { font-size:.83rem; color:#d5e0ec }
summary { cursor:pointer }
img { display:block; object-fit:contain; max-width:100%; max-height:24dvh; margin-top:6px }
.submit-map { min-height:46px; width:100%; border:0; border-radius:8px; padding:6px; background:#8be8d5; color:#152825; font:800 1rem system-ui; cursor:pointer }
.submit-map:disabled { background:#273844; color:#c2cedb; cursor:default }
@media(max-height:650px) { .map-play { --map-attack-height:clamp(220px, 47dvh, 370px) } }
</style>
