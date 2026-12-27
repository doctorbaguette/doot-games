<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'
import { isEligible, type RoundState } from '@doot-games/engine'
import { BirthdayPlayerIdentity } from '@doot-games/ui'
import type { TierMatchContent, TierMatchInput, TierMatchReveal } from './block'
import { readTierRanking } from './logic'
import TierMatchRevealView from './TierMatchReveal.vue'

const props = defineProps<{ content: TierMatchContent; inputs: Map<string, TierMatchInput>; state: RoundState }>()
const room = injectDootRoom()
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval>
onMounted(() => { timer = setInterval(() => { now.value = Date.now() }, 200) })
onUnmounted(() => clearInterval(timer))

const remaining = computed(() => Math.max(0, Math.ceil(((room.round.value.deadline ?? now.value) - now.value) / 1000)))
const progress = computed(() => room.players.value.filter(player => isEligible(player.joinedAtIndex, room.round.value.index)).map(player => ({
  id: player.id, name: player.name, ...readTierRanking(props.content.objects, props.inputs.get(player.id)),
})))
const confirmed = computed(() => progress.value.filter(player => player.confirmed).length)
const reveal = computed(() => room.roundRevealFor(room.round.value.index) as unknown as TierMatchReveal | undefined)
// Locking (by the timer or the host) immediately snapshots the final inputs
// through the reveal pipeline. Later packets cannot change the published score.
watch([() => props.state, room.ready], ([state, ready]) => {
  if (ready && state === 'locked' && room.isHost.value && room.host.can('reveal')) room.host.reveal()
}, { immediate: true })
function closeRound() {
  if (room.host.can('lock')) room.host.lock()
}
</script>

<template>
  <section class="tier-match-host">
    <h2>{{ content.title }}</h2>
    <p v-if="content.description">{{ content.description }}</p>
    <template v-if="state === 'ready'">
      <p>{{ content.prompt }}</p>
      <p>{{ content.objects.length }} Objekte · {{ content.timer }} Sekunden · {{ content.maxPoints }} Punkte</p>
      <button type="button" class="btn btn-primary" :disabled="!room.host.can('open')" @click="room.host.openVoting()">TIER MATCH starten</button>
    </template>
    <template v-else-if="state === 'open' || state === 'locked'">
      <p v-if="state === 'open'"><strong>{{ remaining }} s</strong> verbleibend</p>
      <p v-else>Die Eingabephase ist beendet.</p>
      <p>{{ confirmed }}/{{ progress.length }} Rankings bestätigt</p>
      <ul class="progress-list">
        <li v-for="player in progress" :key="player.id"><BirthdayPlayerIdentity :id="player.id" :name="player.name" size="small" /> · {{ player.count }}/{{ content.objects.length }}<span v-if="player.confirmed"> · bestätigt</span></li>
      </ul>
      <button v-if="state === 'open'" type="button" class="btn btn-ghost" @click="closeRound">Eingabe beenden</button>
    </template>
    <TierMatchRevealView v-else-if="state === 'reveal' && reveal" :content="content" :reveal="reveal" inspect />
  </section>
</template>

<style scoped>
.tier-match-host { width:100%; min-width:0; text-align:left }
.progress-list { display:flex; flex-wrap:wrap; gap:12px 32px; padding-inline-start:24px }
</style>
