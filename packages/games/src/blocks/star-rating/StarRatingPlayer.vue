<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { isEligible } from '@doot-games/engine'
import { ownRating, ratingText, sealRating, type RatingReveal, type StarRatingPublic } from './logic'
import RatingStars from './RatingStars.vue'
import { useRatingRound } from './useRatingRound'

const props = defineProps<{ content: StarRatingPublic }>()
const { room, index, state, total, seconds } = useRatingRound()
const address = computed(() => ({ index: index.value, player: room.me.value.id }))
const confirmed = computed(() => ownRating(props.content, address.value, room.inputFor(index.value))?.steps ?? null)
const choice = ref<number | null>(null)
watch([index, confirmed], () => { choice.value = confirmed.value }, { immediate: true })
const eligible = computed(() => isEligible(room.joinedAtIndex.value, index.value))
const reveal = computed(() => state.value === 'reveal' ? room.roundRevealFor(index.value) as unknown as RatingReveal | undefined : undefined)
const row = computed(() => reveal.value?.rows.find(player => player.id === room.me.value.id))
function confirm() {
  const deadline = room.round.value.deadline
  if (state.value !== 'open' || !room.connected.value || !eligible.value || choice.value === null
    || (deadline !== null && Date.now() >= deadline)) return
  const input = sealRating(props.content, address.value, { steps: choice.value })
  if (input) room.submit(input)
}
</script>

<template>
  <article class="rating-phone">
    <p>Film {{ index + 1 }}/{{ total }}</p>
    <img v-if="content.poster" :src="content.poster" alt="" class="rating-poster" />
    <h2>{{ content.movie }} <small v-if="content.year">({{ content.year }})</small></h2>
    <p>{{ content.question }}</p>
    <template v-if="state === 'open' && eligible && seconds !== 0">
      <strong v-if="seconds !== null" role="timer">{{ seconds }} s</strong>
      <RatingStars :steps="choice" interactive @select="choice = $event" />
      <p aria-live="polite">{{ choice === null ? 'Wähle deine Bewertung' : ratingText(choice) + ' Sterne' }}</p>
      <button type="button" class="btn btn-primary" :disabled="choice === null || choice === confirmed || !room.connected.value"
        @click="confirm">Bewertung bestätigen</button>
      <p v-if="confirmed !== null" role="status">Abgegeben: {{ ratingText(confirmed) }} Sterne. Du kannst deinen Tipp noch ändern.</p>
    </template>
    <template v-else-if="reveal">
      <RatingStars :steps="reveal.correct" animate />
      <p>Lösung: {{ ratingText(reveal.correct) }} Sterne</p>
      <p>{{ row?.steps != null ? 'Dein Tipp: ' + ratingText(row.steps) + ' Sterne' : 'Kein Tipp' }} · {{ ratingText(row?.units ?? 0) }} Punkte</p>
    </template>
    <p v-else-if="!eligible">Du kannst ab dem nächsten Film mitspielen.</p>
    <p v-else role="status">{{ state === 'ready' ? 'Die Regie startet gleich die Antwortphase.' : 'Antwortphase beendet. Warte auf die Auflösung.' }}</p>
  </article>
</template>

<style scoped>
.rating-phone { background:#142442; color:#f8fbff; border-radius:16px; padding:14px; display:grid; justify-items:center; gap:9px; text-align:center }
h2,p { margin:0; overflow-wrap:anywhere }
.rating-poster { display:block; width:min(100%,250px); max-height:37dvh; object-fit:contain; border-radius:9px }
.rating-phone .btn-primary { background:#ffdb78; color:#251805; border-color:#ffdb78 }
</style>
