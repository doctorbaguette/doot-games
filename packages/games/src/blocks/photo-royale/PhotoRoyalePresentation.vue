<script setup lang="ts">
import { onScopeDispose, ref } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'
import { BirthdayPlayerIdentity } from '@doot-games/ui'
import type { PhotoRoyaleContent } from './block'
import { usePhotoRoyale } from './client'
import PhotoRoyaleBracket from './PhotoRoyaleBracket.vue'
import PhotoRoyaleDuel from './PhotoRoyaleDuel.vue'
import PhotoRoyaleFrame from './PhotoRoyaleFrame.vue'

defineProps<{ content: PhotoRoyaleContent }>()
const room = injectDootRoom()
const run = ref('')
const { view, remaining, error } = usePhotoRoyale(run, false, true)
const off = room.onExtra(`photo-royale/${room.round.value.index}`, value => {
  const signal = value as { id?: string } | null
  if (signal?.id && /^[a-f0-9]{32}$/.test(signal.id)) run.value = signal.id
})
onScopeDispose(off)
</script>

<template>
  <PhotoRoyaleFrame class="photo-presentation">
    <h2>{{ content.prompt }}</h2>
    <p v-if="!view" role="status">{{ error || 'Die Fotorunde wird vorbereitet …' }}</p>
    <template v-else>
      <template v-if="view.stage === 'upload' || view.stage === 'review'">
        <strong v-if="view.stage === 'upload'" class="photo-clock">{{ remaining }} s</strong>
        <p>{{ view.submitted }} Fotos eingereicht</p>
      </template>
      <p v-else-if="view.stage === 'between'">Das nächste Duell wird vorbereitet.</p>
      <p v-else-if="view.stage === 'empty'">Die Runde endet ohne Wertung.</p>
      <h2 v-if="view.champion" class="photo-champion"><BirthdayPlayerIdentity :id="view.champion.id" :name="view.champion.name" size="large" show-character /> gewinnt!</h2>
      <PhotoRoyaleDuel v-if="view.duel" :key="view.duel.id" :view="view" :remaining="remaining" presentation />
      <PhotoRoyaleBracket :view="view" />
    </template>
  </PhotoRoyaleFrame>
</template>

<style scoped>
h2,p { margin:0 }
.photo-clock { color:#ffdf91; font-size:clamp(2rem,4vw,4rem); font-variant-numeric:tabular-nums }
.photo-champion { color:#ffdf91 }
</style>
