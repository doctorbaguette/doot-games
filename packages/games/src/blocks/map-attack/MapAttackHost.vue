<script setup lang="ts">
import { computed } from 'vue'
import { isEligible, type RoundState } from '@doot-games/engine'
import { injectDootRoom } from '@doot-games/engine/vue'
import MapAttackHostView from './MapAttackHostView.vue'
import { readMapAttackInput, type MapAttackInput, type MapAttackPublic, type MapAttackReveal } from './logic'
import { useMapAttackCountdown } from './countdown'

const props = defineProps<{ content: MapAttackPublic; inputs: Map<string, MapAttackInput>; state: RoundState }>()
const room = injectDootRoom()
const remaining = useMapAttackCountdown(() => room.round.value.deadline)
const reveal = computed(() => room.roundRevealFor(room.round.value.index) as unknown as MapAttackReveal | undefined)
const progress = computed(() => room.players.value.filter(player => isEligible(player.joinedAtIndex, room.round.value.index)).map(player => {
  const input = readMapAttackInput(props.content, props.inputs.get(player.id))
  return { id: player.id, name: player.name, count: input?.pins.length ?? 0, confirmed: input?.confirmed ?? false }
}))
</script>

<template>
  <MapAttackHostView :content="content" :state="state" :progress="progress" :remaining="remaining" :reveal="reveal"
    :can-open="room.host.can('open')" :can-lock="room.host.can('lock')" :can-reveal="room.host.can('reveal')"
    @open="room.host.openVoting()" @lock="room.host.lock()" @reveal="room.host.reveal()" />
</template>
