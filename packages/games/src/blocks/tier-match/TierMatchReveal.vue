<script setup lang="ts">
import { computed, ref } from 'vue'
import { BirthdayPlayerIdentity } from '@doot-games/ui'
import type { TierMatchContent, TierMatchReveal } from './block'
import TierMatchBoard from './TierMatchBoard.vue'

const props = defineProps<{ content: TierMatchContent; reveal: TierMatchReveal; inspect?: boolean }>()
const selected = ref('')
const ranking = computed(() => props.reveal.rankings.find(row => row.id === selected.value))
</script>

<template>
  <section class="tier-reveal">
    <h3>Richtiges Ranking</h3>
    <TierMatchBoard :objects="content.objects" :assignments="reveal.solution" locked />
    <img v-if="reveal.revealImage" class="reference" :src="reveal.revealImage" alt="Originalranking" />
    <h3>Rangliste</h3>
    <ol class="rankings">
      <li v-for="row in reveal.rankings" :key="row.id" :class="{ 'top-result': row.hits > 0 && row.hits === reveal.rankings[0]?.hits }">
        <component :is="inspect ? 'button' : 'span'" :class="{ 'btn btn-ghost': inspect }"
          :type="inspect ? 'button' : undefined" :aria-pressed="inspect ? selected === row.id : undefined"
          @click="inspect && (selected = selected === row.id ? '' : row.id)">
          <BirthdayPlayerIdentity :id="row.id" :name="row.name" size="small" />
          · {{ row.hits }}/{{ content.objects.length }} · {{ row.points }} Punkte
        </component>
      </li>
    </ol>
    <template v-if="ranking">
      <h3><BirthdayPlayerIdentity :id="ranking.id" :name="ranking.name" size="medium" show-character /></h3>
      <TierMatchBoard :objects="content.objects" :assignments="ranking.assignments" :solution="reveal.solution" locked />
    </template>
  </section>
</template>

<style scoped>
.rankings { display:flex; flex-wrap:wrap; gap:12px 32px; padding-inline-start:24px }
.top-result { color:var(--primary) }
.top-result .btn { border-color:#d6ad61 }
.reference { display:block; max-width:100%; max-height:40vh; margin-top:12px; object-fit:contain }
</style>
