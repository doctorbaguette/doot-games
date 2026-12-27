import { computed, onMounted, onUnmounted, ref } from 'vue'
import { injectDootRoom } from '@doot-games/engine/vue'

export function useRatingRound() {
  const room = injectDootRoom()
  const index = computed(() => room.round.value.index)
  const state = computed(() => room.round.value.state)
  const total = computed(() => (room.config.value as { rounds?: unknown[] } | null)?.rounds?.length ?? 1)
  const now = ref(Date.now())
  let clock: ReturnType<typeof setInterval>
  onMounted(() => { clock = setInterval(() => { now.value = Date.now() }, 100) })
  onUnmounted(() => clearInterval(clock))
  const seconds = computed(() => {
    const { deadline } = room.round.value
    return state.value === 'open' && deadline !== null ? Math.max(0, Math.ceil((deadline - now.value) / 1000)) : null
  })
  return { room, index, state, total, seconds }
}
