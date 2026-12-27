<script setup lang="ts">
import { injectDootRoom, provideDootRoom } from '@doot-games/engine/vue'
import type { GamePlugin } from '@doot-games/sdk'
import { computed, onScopeDispose, provide, type Component } from 'vue'
import { BIRTHDAY_POINTS_KEY } from '@doot-games/games'
import { birthdayLeaderboard, type BirthdayBoardState } from '../utils/birthdayBoard'
import { createSessionGameScope } from '../utils/sessionGameAdapter'
const props = defineProps<{ plugin: GamePlugin; view: Component; executionId: string; host?: boolean; birthdayState?: BirthdayBoardState; title?: string }>()
const base = injectDootRoom()
const board = useBirthdayBoard(base)
provide(BIRTHDAY_POINTS_KEY, computed(() => {
  const state = props.birthdayState ?? board.value
  return Object.fromEntries((state ? birthdayLeaderboard(state) : []).map(p => [p.id, p.points]))
}))
const scope = createSessionGameScope(base, props.executionId)
provideDootRoom(scope.room)
onScopeDispose(() => scope.dispose(!!props.host))
</script>

<template>
  <component :is="view" :plugin="plugin" :session-mode="true" :title="title" />
</template>
