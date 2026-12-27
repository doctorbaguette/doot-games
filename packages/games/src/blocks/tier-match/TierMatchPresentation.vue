<script setup lang="ts">
import type { RoundState } from '@doot-games/engine'
import type { TierMatchContent, TierMatchReveal as Reveal } from './block'
import TierMatchReveal from './TierMatchReveal.vue'
defineOptions({ inheritAttrs: false })
defineProps<{ content: TierMatchContent; state: RoundState; reveal?: Reveal }>()
</script>

<template>
  <TierMatchReveal v-if="state === 'reveal' && reveal" :content="content" :reveal="reveal" />
  <div v-else class="tier-objects">
    <figure v-for="object in content.objects" :key="object.id">
      <img v-if="object.image" :src="object.image" alt="" />
      <figcaption>{{ object.name }}</figcaption>
    </figure>
  </div>
</template>

<style scoped>
.tier-objects { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr)); gap:12px }
figure { display:grid; gap:5px; place-items:center; background:var(--surface-2); border-radius:8px; margin:0; padding:8px; text-align:center }
img { width:100%; height:clamp(90px,18vh,210px); object-fit:contain }
figcaption { overflow-wrap:anywhere }
</style>
