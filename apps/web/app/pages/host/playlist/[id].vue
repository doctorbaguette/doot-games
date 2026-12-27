<script setup lang="ts">
// Hosts a SAVED session lineup (playlist). Fetches its ordered game ids, then runs
// them through the same SessionHostRoom (skipping the picker).
import { boardMediaIds, type BoardDefinition } from '@doot-games/sdk'
const route = useRoute()
const id = computed(() => String(route.params.id))
if (id.value === 'local-board' && route.query.test === '1') {
  await navigateTo('/host/playlist/local-board', { replace: true })
}
const test = computed(() => route.query.test === '1')
const testImages = computed(() => test.value && route.query.images === '1')
const dev = import.meta.dev
const { data: playlist, error } = await useFetch<{ name: string; games: string[]; board: BoardDefinition | null; mediaUrls: Record<string, string>; isOwner: boolean; testRoom: boolean; testImages: boolean }>(() => `/api/playlists/${id.value}${test.value ? `?test=1${testImages.value ? '&images=1' : ''}` : ''}`, { server: id.value !== 'local-board' })
const media = computed(() => playlist.value?.testRoom && !playlist.value.testImages && playlist.value.board
  ? Object.fromEntries(boardMediaIds(playlist.value.board).map(id => [id, '/favicon.svg']))
  : playlist.value?.mediaUrls)
useDootSeo({ title: playlist.value?.name ?? 'Host a session' })
</script>

<template>
  <ClientOnly>
    <SessionHostRoom v-if="playlist?.board && playlist.testRoom === test && playlist.testImages === testImages" :key="`${id}:${test}:${testImages}`"
      :board-definition="playlist.board" :board-source-id="id" :board-media-urls="media"
      :test-room="dev && playlist.testRoom" :test-images="dev && playlist.testImages" :offer-test="dev && playlist.isOwner && id !== 'local-board'" />
    <SessionHostRoom v-else-if="playlist?.games?.length" :game-ids="playlist.games" />
    <div v-else class="boot">
      <template v-if="error">
        <h2>Lineup not found</h2>
        <p>This session lineup is private or no longer exists.</p>
        <NuxtLink to="/host/session" class="btn btn-primary">Build a session</NuxtLink>
      </template>
      <template v-else>Setting up the session…</template>
    </div>
    <template #fallback><div class="boot">Setting up the session…</div></template>
  </ClientOnly>
</template>

<style scoped>
.boot {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 12px; min-height: 100vh; text-align: center; color: var(--ink-soft); padding: 24px;
}
.boot h2 { font-size: 26px; font-weight: 800; color: var(--ink); }
.boot .btn { margin-top: 8px; }
</style>
