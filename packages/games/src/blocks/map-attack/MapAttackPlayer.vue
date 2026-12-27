<script setup lang="ts">
import { computed } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'
import MapAttackPlayView from './MapAttackPlayView.vue'
import type { MapAttackInput, MapAttackPublic, MapAttackReveal } from './logic'
import { ownMapAttackInput, sealMapAttackInput } from './submissions'
import { useMapAttackCountdown } from './countdown'

const props = defineProps<{ content: MapAttackPublic }>()
const room = injectDootRoom()
const index = computed(() => room.round.value.index)
const remaining = useMapAttackCountdown(() => room.round.value.deadline)
const eligible = computed(() => index.value >= room.joinedAtIndex.value)
const address = computed(() => ({ index: index.value, player: room.me.value.id }))
const input = computed(() => ownMapAttackInput(props.content, address.value, room.inputFor(index.value)) ?? { pins: [], confirmed: false })
const reveal = computed(() => room.roundRevealFor(index.value) as unknown as MapAttackReveal | undefined)
function submit(value: MapAttackInput) {
  const { state, deadline } = room.round.value
  if (!room.ready.value || !eligible.value || state !== 'open' || deadline === null || deadline <= Date.now()) return
  const sealed = sealMapAttackInput(props.content, address.value, value)
  if (sealed) room.submit(sealed)
}
</script>

<template>
  <MapAttackPlayView :content="content" :input="input" :state="room.round.value.state" :remaining="remaining"
    :eligible="eligible" :reveal="reveal" :player-id="room.me.value.id" @submit="submit" />
</template>
