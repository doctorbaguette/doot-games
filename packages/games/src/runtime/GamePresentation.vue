<script setup lang="ts">
import { injectDootRoom } from '@doot-games/engine/vue'
import type { GameComposition, GamePlugin, StandardResults } from '@doot-games/sdk'
import { MediaFrame } from '@doot-games/ui'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import GameResults from './GameResults.vue'
import { getBlock } from './derive'

const props = defineProps<{ plugin: GamePlugin; title?: string }>()
const room = injectDootRoom()
const config = computed(() => room.config.value as unknown as GameComposition | undefined)
const instance = computed(() => config.value?.rounds[room.round.value.index])
const block = computed(() => instance.value && getBlock(props.plugin, instance.value.block))
const state = computed(() => room.round.value.state)
const content = computed(() => (room.runtimeContentFor(room.round.value.index) ?? instance.value?.content) as { prompt?: string; image?: string; description?: string } | undefined)
const reveal = computed(() => state.value === 'reveal' ? room.roundRevealFor(room.round.value.index) : undefined)
const results = computed(() => room.results.value as unknown as StandardResults | undefined)
const ownPrompt = computed(() => ['map-attack', 'photo-royale', 'external-challenge'].includes(block.value?.kind ?? ''))
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval>
onMounted(() => { clock = setInterval(() => { now.value = Date.now() }, 200) })
onUnmounted(() => clearInterval(clock))
const remaining = computed(() => {
  const deadline = room.round.value.deadline
  return state.value === 'open' && deadline !== null ? Math.max(0, Math.ceil((deadline - now.value) / 1000)) : null
})
const phaseLabel = computed(() => ({
  ready: 'Gleich geht’s los',
  open: block.value?.kind === 'drawvote' ? 'Abstimmung offen' : 'Eingabe offen',
  locked: 'Eingabe geschlossen',
  reveal: 'Auflösung',
})[state.value])
</script>

<template>
  <section class="public-game">
    <header>
      <h1>{{ title || config?.title || plugin.manifest.name }}</h1>
      <div v-if="room.phase.value === 'active' && block && block.kind !== 'photo-royale' && block.kind !== 'external-challenge' && block.kind !== 'horse-race' && block.kind !== 'star-rating'" class="public-phase">
        <span>{{ phaseLabel }}</span>
        <time v-if="remaining !== null" aria-label="Verbleibende Sekunden">{{ remaining }} s</time>
      </div>
    </header>
    <GameResults v-if="room.phase.value === 'results' && results" :results="results" compact />
    <template v-else-if="room.phase.value === 'active' && block && content">
      <div v-if="!ownPrompt && (content.prompt || content.image)" class="public-task">
        <h2 v-if="content.prompt">{{ content.prompt }}</h2>
        <p v-if="content.description">{{ content.description }}</p>
        <MediaFrame v-if="content.image" :key="content.image" :src="content.image" max-h="32dvh" />
      </div>
      <component v-if="block.Presentation" :is="block.Presentation" :key="room.round.value.index"
        :content="content" :state="state" :reveal="reveal" presentation />
    </template>
    <p v-else role="status">Das Spiel wird vorbereitet …</p>
  </section>
</template>

<style scoped>
.public-game { min-width:0; display:grid; align-content:start; gap:clamp(12px,2vh,24px); font-size:clamp(16px,1.3vw,25px) }
header { display:flex; justify-content:space-between; align-items:center; gap:14px; padding-block-end:12px; border-bottom:1px solid var(--line) }
h1,h2,p { margin:0; overflow-wrap:anywhere }
h1 { font-size:clamp(28px,3vw,64px); line-height:1.04 }
h2 { font-size:clamp(23px,2.4vw,47px); line-height:1.15 }
.public-phase { flex:none; display:flex; align-items:center; gap:14px; color:var(--ink-soft) }
time { font-size:clamp(26px,3vw,58px); font-weight:800; color:var(--primary); font-variant-numeric:tabular-nums }
.public-task { display:grid; justify-items:center; gap:10px; text-align:center }
@media(max-width:600px) { header { align-items:start; flex-direction:column } }
</style>
