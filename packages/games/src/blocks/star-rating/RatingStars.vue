<script setup lang="ts">
import { ratingText } from './logic'

const props = defineProps<{ steps: number | null; interactive?: boolean; animate?: boolean }>()
const emit = defineEmits<{ select: [steps: number] }>()
</script>

<template>
  <div class="rating-stars" :class="{ 'rating-animate': animate }" :role="interactive ? 'group' : 'img'"
    :aria-label="interactive ? 'Sternebewertung wählen' : steps === null ? 'Keine Bewertung' : ratingText(steps) + ' Sterne'">
    <span v-for="star in 5" :key="star" class="rating-star"
      :style="{ '--fill': Math.max(0, Math.min(100, ((props.steps ?? 0) - (star - 1) * 2) * 50)) + '%',
        '--delay': (star - 1) * 110 + 'ms' }">
      <span class="rating-glyph" aria-hidden="true">★</span>
      <template v-if="interactive">
        <button v-for="step in [star * 2 - 1, star * 2]" :key="step" type="button" class="rating-half"
          :aria-label="ratingText(step) + ' Sterne'" :aria-pressed="step === steps" @click="emit('select', step)" />
      </template>
    </span>
  </div>
</template>

<style scoped>
.rating-stars { display:flex; width:fit-content; max-width:100%; color:#37df88; gap:2px }
.rating-star { position:relative; display:grid; grid-template-columns:repeat(2,minmax(24px,1fr)); min-height:44px }
.rating-glyph { font-size:clamp(2rem,10vw,3.8rem); line-height:1; grid-area:1/1/2/3; align-self:center;
  background:linear-gradient(to right,#37df88 var(--fill),#647487 var(--fill)); background-clip:text; color:transparent }
.rating-half { grid-row:1; position:relative; z-index:1; background:transparent; color:inherit; border:0; cursor:pointer; padding:0 }
.rating-half:first-of-type { grid-column:1 }
.rating-half:last-of-type { grid-column:2 }
.rating-half:focus-visible { outline:2px solid #fff4c2; outline-offset:-3px; border-radius:4px }
.rating-animate .rating-glyph { animation:rating-light .28s var(--delay) both }
@keyframes rating-light { from { opacity:.22; transform:scale(.82) } }
@media(prefers-reduced-motion:reduce) { .rating-animate .rating-glyph { animation:none } }
</style>
