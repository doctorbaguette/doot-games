<script setup lang="ts">
import type { RoundState } from '@doot-games/engine'
import { BirthdayPlayerIdentity } from '@doot-games/ui'
import MapAttackMap from './MapAttackMap.vue'
import MapAttackRevealView from './MapAttackReveal.vue'
import { formatMapDistance, type MapAttackPublic, type MapAttackReveal } from './logic'

defineProps<{
  content: MapAttackPublic; state: RoundState; remaining?: number; reveal?: MapAttackReveal
  progress?: { id: string; name: string; count: number; confirmed: boolean }[]
  presentation?: boolean
  canOpen?: boolean; canLock?: boolean; canReveal?: boolean
}>()
defineEmits<{ open: []; lock: []; reveal: [] }>()
</script>

<template>
  <section class="map-host">
    <header>
      <div class="host-prompt">
        <h2 v-if="!presentation">{{ content.title }}</h2>
        <p>{{ content.prompt }}</p>
        <small v-if="content.description">{{ content.description }}</small>
        <small>{{ content.mode === 'pinpoint' ? 'PINPOINT' : 'FIND THEM ALL' }} · {{ content.pinCount }} {{ content.pinCount === 1 ? 'Ort' : 'Orte' }} · {{ content.maxPoints }} Punkte
          <template v-if="content.mode === 'find-all'"> · Trefferradius {{ formatMapDistance(content.radius) }}</template></small>
      </div>
      <img v-if="content.image" :src="content.image" alt="Bildhinweis zur Kartenaufgabe" />
      <time v-if="state === 'open' && remaining !== undefined" class="host-clock" aria-label="Verbleibende Sekunden" :class="{ urgent: remaining <= 10 }">{{ remaining }} s</time>
    </header>
    <template v-if="state === 'reveal'">
      <MapAttackRevealView v-if="reveal" :content="content" :result="reveal" />
      <p v-else role="status">Die Auflösung wird geladen …</p>
    </template>
    <template v-else>
      <MapAttackMap :start="content.start" :bounds="content.bounds" :style="content.style" label="Öffentliche Karte" />
      <div class="actions">
        <button v-if="canOpen" type="button" @click="$emit('open')">MAP ATTACK starten · {{ content.timer }} s</button>
        <button v-if="canLock" type="button" @click="$emit('lock')">Eingabe beenden</button>
        <button v-if="canReveal" type="button" @click="$emit('reveal')">Auflösung starten</button>
      </div>
      <ul v-if="progress?.length && state !== 'ready'" class="progress" aria-label="Abgabefortschritt">
        <li v-for="row in progress" :key="row.id" :class="{ confirmed: row.confirmed }">
          <BirthdayPlayerIdentity :id="row.id" :name="row.name" size="small" /> · {{ row.count }}/{{ content.pinCount }}<span v-if="row.confirmed"> · bestätigt</span>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.map-host { --map-attack-height:clamp(290px, 54dvh, 720px); display:grid; width:100%; min-width:0; gap:10px; padding:12px; box-sizing:border-box; border-radius:12px; background:#121d28; color:#f2f6fc; text-align:left; font-family:system-ui,sans-serif }
header { display:flex; align-items:start; justify-content:space-between; gap:12px }
.host-prompt { min-width:0; overflow-wrap:anywhere }
h2,p { margin:0 }
h2 { font-size:clamp(1.3rem, 3.2vw, 3.5rem); line-height:1.1; font-weight:800 }
header p { font-size:clamp(1rem, 1.7vw, 2rem); margin:.15em 0 }
small { display:block; color:#d5e0ec; font-size:clamp(.75rem, 1.1vw, 1.2rem) }
img { width:min(16vw, 200px); max-height:14vh; object-fit:contain }
.host-clock { flex:none; background:#203746; color:#b0f3e8; padding:.1em .3em; font-weight:800; font-size:clamp(1.5rem, 4vw, 4.5rem); border-radius:10px; font-variant-numeric:tabular-nums }
.host-clock.urgent { color:#ffb0ac }
.actions:empty { display:none }
.actions button { padding:8px 14px; min-height:44px; border:0; border-radius:8px; background:#8be8d5; color:#152825; font:800 1rem system-ui; cursor:pointer }
.progress { display:flex; flex-wrap:wrap; gap:5px; list-style:none; margin:0; padding:0; max-height:110px; overflow:auto }
.progress li { max-width:100%; padding:4px 8px; overflow-wrap:anywhere; border:1px solid #516477; border-radius:6px; color:#e4edf7; font-size:clamp(.88rem, 1.1vw, 1.2rem) }
.progress .confirmed { border-color:#80e7ce; color:#adf3e3 }
</style>
