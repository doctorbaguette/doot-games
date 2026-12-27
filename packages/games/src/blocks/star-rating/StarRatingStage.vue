<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { BirthdayPlayerIdentity } from '@doot-games/ui'
import { isEligible } from '@doot-games/engine'
import { ratingStandings, ratingText, type RatingReveal, type StarRatingPublic } from './logic'
import RatingStars from './RatingStars.vue'
import { useRatingRound } from './useRatingRound'

const props = defineProps<{ content: StarRatingPublic; submitted?: string[] }>()
const { room, index, total, state, seconds } = useRatingRound()
const status = ref<string[]>([])
watch(index, (i, _, cleanup) => {
  status.value = []
  if (props.submitted !== undefined) return
  cleanup(room.onExtra(`star-rating/progress/${i}`, value => {
    status.value = Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
  }))
}, { immediate: true })
const reveal = computed(() => state.value === 'reveal' ? room.roundRevealFor(index.value) as unknown as RatingReveal | undefined : undefined)
const totals = computed(() => ratingStandings(Array.from({ length: index.value + 1 },
  (_, i) => room.roundRevealFor(i) as unknown as RatingReveal | undefined)))
const roster = computed(() => room.players.value.filter(player => isEligible(player.joinedAtIndex, index.value)))
</script>

<template>
  <section class="rating-stage">
    <header>
      <p>Film {{ index + 1 }}/{{ total }}</p>
      <strong v-if="seconds !== null" role="timer">{{ seconds }} s</strong>
    </header>
    <div class="rating-movie">
      <img v-if="content.poster" :src="content.poster" alt="" />
      <div>
        <h2>{{ content.movie }} <small v-if="content.year">({{ content.year }})</small></h2>
        <p>{{ content.question }}</p>
        <div v-if="reveal" class="rating-solution" role="status">
          <strong>{{ ratingText(reveal.correct) }} Sterne</strong>
          <RatingStars :steps="reveal.correct" animate />
        </div>
      </div>
    </div>
    <ul v-if="!reveal" class="rating-roster" aria-label="Abgabestatus">
      <li v-for="player in roster" :key="player.id">
        <BirthdayPlayerIdentity :id="player.id" :name="player.name" size="small" />
        <small>{{ (submitted ?? status).includes(player.id) ? 'Abgegeben' : 'Offen' }}</small>
      </li>
    </ul>
    <template v-else>
      <ul class="rating-roster rating-reveal" aria-label="Tipps">
        <li v-for="row in reveal.rows" :key="row.id" :class="{ exact: row.units === 2 }">
          <BirthdayPlayerIdentity :id="row.id" :name="row.name" size="small" />
          <small>{{ row.steps === null ? 'Kein Tipp' : ratingText(row.steps) + ' Sterne' }} · {{ ratingText(row.units) }} Punkte</small>
        </li>
      </ul>
      <div class="rating-standings">
        <h3>{{ index + 1 === total ? 'Endstand' : 'Zwischenstand' }}</h3>
        <ol>
          <li v-for="row in totals" :key="row.id">
            <BirthdayPlayerIdentity :id="row.id" :name="row.name" size="small" />
            <strong>{{ row.score.toLocaleString('de-DE') }} Punkte</strong>
          </li>
        </ol>
      </div>
    </template>
  </section>
</template>

<style scoped>
.rating-stage { display:grid; gap:12px; color:#fff2cc; background:#151d42; border-radius:20px; padding:clamp(10px,2vw,24px) }
header { display:flex; align-items:center; justify-content:space-between }
header p,header strong { background:#ffda76; color:#281a06; border-radius:99px; padding:5px 14px; font-weight:900 }
h2,h3,p { margin:0; overflow-wrap:anywhere }
h2 { font-size:clamp(1.7rem,4vw,4rem); line-height:.97; font-weight:950 }
h2 small { font-size:.55em }
.rating-movie { display:flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:clamp(10px,3vw,34px); text-align:center }
.rating-movie img { display:block; height:clamp(150px,34dvh,410px); max-width:100%; object-fit:contain; border-radius:10px }
.rating-movie p { margin-top:8px }
.rating-solution { display:grid; justify-items:center; font-size:clamp(1.2rem,3vw,2.4rem); color:#87f0b4; padding-top:9px }
.rating-roster,.rating-standings ol { display:flex; flex-wrap:wrap; gap:6px; list-style:none; margin:0; padding:0 }
.rating-roster li,.rating-standings li { display:grid; gap:4px; background:#ffedbd; padding:5px 9px; color:#271906; border-radius:10px }
.rating-roster .exact { background:#b9efc3; color:#13552e }
.rating-standings { display:grid; gap:6px }
.rating-reveal { animation:rating-entries .3s .62s both }
@keyframes rating-entries { from { opacity:0; translate:0 6px } }
@media(prefers-reduced-motion:reduce) { .rating-reveal { animation:none } }
</style>
