<script setup lang="ts">
import { computed } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'
import type { RelayValue } from '@doot-games/engine'
import type { TierMatchAssignments } from '@doot-games/sdk'
import type { TierMatchContent, TierMatchReveal } from './block'
import { readTierRanking } from './logic'
import TierMatchBoard from './TierMatchBoard.vue'

const props = defineProps<{ content: TierMatchContent }>()
const room = injectDootRoom()
const index = computed(() => room.round.value.index)
const eligible = computed(() => index.value >= room.joinedAtIndex.value)
const ranking = computed(() => readTierRanking(props.content.objects, room.inputFor(index.value)))
const open = computed(() => room.round.value.state === 'open' && eligible.value)
const reveal = computed(() => room.roundRevealFor(index.value) as unknown as TierMatchReveal | undefined)
const result = computed(() => reveal.value?.rankings.find(row => row.id === room.me.value.id))
function save(assignments: TierMatchAssignments, confirmed = false) {
  if (!open.value) return
  room.submit({ assignments, confirmed } as RelayValue)
}
</script>

<template>
  <section class="tier-match-player">
    <h2>{{ content.title }}</h2>
    <p v-if="content.description">{{ content.description }}</p>
    <template v-if="room.round.value.state === 'reveal'">
      <template v-if="reveal">
        <p v-if="result">{{ result.hits }}/{{ content.objects.length }} Treffer · {{ result.points }} Punkte</p>
        <TierMatchBoard v-if="result" :objects="content.objects" :assignments="result.assignments" :solution="reveal.solution" locked />
        <h3>Richtiges Ranking</h3>
        <TierMatchBoard :objects="content.objects" :assignments="reveal.solution" locked />
        <img v-if="reveal.revealImage" class="reference" :src="reveal.revealImage" alt="Originalranking" />
      </template>
      <p v-else role="status">Die Auflösung wird geladen …</p>
    </template>
    <template v-else-if="open">
      <p>{{ content.prompt }}</p>
      <p role="status">{{ ranking.count }}/{{ content.objects.length }} zugeordnet<span v-if="ranking.confirmed"> · bestätigt</span></p>
      <TierMatchBoard :objects="content.objects" :assignments="ranking.assignments" :locked="ranking.confirmed"
        @update:assignments="save($event)" />
      <button v-if="ranking.confirmed" type="button" class="btn btn-ghost" @click="save(ranking.assignments)">Weiter bearbeiten</button>
      <button v-else type="button" class="btn btn-primary" :disabled="ranking.count !== content.objects.length"
        @click="save(ranking.assignments, true)">Ranking bestätigen</button>
    </template>
    <p v-else>{{ eligible ? 'Warte auf den Host.' : 'Diese Runde hat bereits begonnen.' }}</p>
  </section>
</template>

<style scoped>
.tier-match-player { min-width:0; width:100%; text-align:left }
.tier-match-player > button { margin-top:12px; min-height:44px }
.reference { display:block; max-width:100%; margin-top:12px }
</style>
