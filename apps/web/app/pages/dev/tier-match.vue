<script setup lang="ts">
import { computed, ref } from 'vue'
import { TierMatchBoard } from '@doot-games/games'
import { PhoneShell } from '@doot-games/ui'
import type { TierMatchAssignments } from '@doot-games/sdk'

if (!import.meta.dev) throw createError({ statusCode: 404 })
definePageMeta({ layout: false })
const route = useRoute()
const count = computed(() => Math.max(1, Math.min(60, Number(route.query.count) || 20)))
const objects = computed(() => Array.from({ length: count.value }, (_, i) => ({
  id: `sample-${i}`, name: `Objekt ${i + 1}`, image: '',
})))
const assignments = ref<TierMatchAssignments>({})
</script>

<template>
  <ClientOnly>
    <PhoneShell>
      <h1>TIER MATCH</h1>
      <p>{{ Object.keys(assignments).length }}/{{ objects.length }} zugeordnet</p>
      <TierMatchBoard v-model:assignments="assignments" :objects="objects" />
    </PhoneShell>
  </ClientOnly>
</template>
