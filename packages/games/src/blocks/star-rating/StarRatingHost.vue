<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'
import type { StarRatingContent } from './block'
import StarRatingStage from './StarRatingStage.vue'
import { ratingText } from './logic'

const props = defineProps<{ content: StarRatingContent }>()
const room = injectDootRoom()
const index = computed(() => room.round.value.index)
const submitted = computed(() => [...room.inputsFor(index.value).keys()].sort())
const notes = ref(props.content.moderation?.notes ?? '')
const notesKey = computed(() => `doot-star-rating-notes:${room.code.value}:${room.meta.value?.sessionRunId ?? 'standalone'}:${index.value}`)
onMounted(() => {
  try { notes.value = sessionStorage.getItem(notesKey.value) ?? notes.value } catch { /* Optional local notes. */ }
  watch([index, () => submitted.value.join('|'), room.connected], ([i]) => {
    if (room.connected.value) room.publishExtra(`star-rating/progress/${i}`, submitted.value)
  }, { immediate: true })
})
function updateNotes(event: Event) {
  notes.value = (event.target as HTMLTextAreaElement).value
  try { sessionStorage.setItem(notesKey.value, notes.value) } catch { /* Notes remain editable in memory. */ }
}
</script>

<template>
  <div class="rating-host">
  <StarRatingStage :content="content" :submitted="submitted" />
  <details v-if="content.moderation" class="rating-moderation">
    <summary>Private Moderationskarte</summary>
    <h3>{{ content.movie }} <small v-if="content.year">({{ content.year }})</small></h3>
    <p v-if="content.correct !== null"><strong>Lösung: {{ ratingText(content.correct) }} Sterne</strong></p>
    <p v-else role="alert">Die Lösung fehlt. Bitte im Editor ergänzen.</p>
    <p>{{ content.moderation.viewings.length }} dokumentierte Sichtungen</p>
    <ul v-if="content.moderation.viewings.length">
      <li v-for="(viewing, i) in content.moderation.viewings" :key="i">
        {{ viewing.date }} · {{ viewing.rating === null ? 'Ohne Sternebewertung' : ratingText(viewing.rating) + ' Sterne' }}<template v-if="viewing.rewatch"> · Rewatch</template>
      </li>
    </ul>
    <p v-if="content.moderation.personal"><strong>Persönlich</strong> {{ content.moderation.personal }}</p>
    <p v-if="content.moderation.trivia"><strong>Filmtrivia</strong> {{ content.moderation.trivia }}</p>
    <label>Private Moderationsnotizen<textarea :value="notes" rows="3" maxlength="4000" @input="updateNotes" /></label>
  </details>
  </div>
</template>

<style scoped>
.rating-host { width:100%; min-width:0 }
.rating-moderation { margin-block:10px; padding:12px; border:1px solid var(--line,#68738e); border-radius:12px; white-space:pre-wrap }
summary { cursor:pointer; font-weight:800 }
.rating-moderation label { display:grid; gap:4px }
.rating-moderation textarea { width:100%; min-width:0 }
</style>
