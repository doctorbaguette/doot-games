import { computed, onMounted, onUnmounted, ref } from 'vue'

export function useMapAttackCountdown(deadline: () => number | null) {
  const now = ref(Date.now())
  let interval: ReturnType<typeof setInterval>
  onMounted(() => { interval = setInterval(() => { now.value = Date.now() }, 200) })
  onUnmounted(() => clearInterval(interval))
  return computed(() => Math.max(0, Math.ceil(((deadline() ?? now.value) - now.value) / 1000)))
}
