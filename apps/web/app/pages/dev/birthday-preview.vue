<script setup lang="ts">
// Development-only visual fixture, with the real components and pure game logic.
// No relay connection, real players, or stored board is created here.
import { computed } from 'vue'
import { createDefaultBoard } from '@doot-games/sdk'
import { PhoneShell, Stage } from '@doot-games/ui'
import TournamentBracket from '../../../../../packages/games/src/blocks/external-challenge/TournamentBracket.vue'
import { createTournament, currentMatch, startMatch, confirmMatch } from '../../../../../packages/games/src/blocks/external-challenge/tournament'
import { newBirthdayBoard } from '../../utils/birthdayBoard'
if (!import.meta.dev) throw createError({ statusCode: 404 })
definePageMeta({ layout: false })
const route = useRoute()
const state = computed(() => {
  const board = createDefaultBoard()
  board.slots[0] = { id: 'preview-quiz', label: 'Eine vollständige Frage mit einem langen Titel', value: 100, description: 'Hier steht die öffentliche Beschreibung der Challenge.', target: { kind: 'builtin', game: 'brains' } }
  board.slots[1] = { id: 'preview-drawing', label: 'Zeichnen und abstimmen', value: 100, target: { kind: 'builtin', game: 'draw' } }
  board.slots[2] = { id: 'preview-versus', label: 'Turnier', value: 100, target: { kind: 'builtin', game: 'versus' } }
  const result = newBirthdayBoard(board)
  result.completed = [{ cellId: 'preview-drawing', runId: 'preview-completed', scores: [] }]
  result.active = { cellId: 'preview-versus', runId: 'preview-active' }
  result.lastRun = result.active
  return result
})
const tournament = computed(() => {
  const count = [4, 6, 8, 16].includes(Number(route.query.players)) ? Number(route.query.players) : 8
  let t = createTournament(Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: i === 0 ? 'Alexandra mit einem besonders langen Namen' : `Spieler ${i + 1}` })), () => 0.42)
  const finish = route.query.stage === 'finished'
  const limit = finish ? count - 1 : Math.max(1, Math.floor(count / 2) - 1)
  for (let n = 0; n < limit; n++) {
    const m = currentMatch(t)!
    t = confirmMatch(startMatch(t, m.id), m.id, m.slots[0]!)
  }
  const next = currentMatch(t)
  return next ? startMatch(t, next.id) : t
})
</script>

<template>
  <ClientOnly><component :is="route.query.host === '1' ? Stage : PhoneShell" class="preview"><p class="preview-notice">Mobile Vorschau · Entwicklungsmodus · Beispieldaten</p>
    <BirthdayBoard :state="state" :host="route.query.host === '1'" />
    <section class="tournament-preview"><TournamentBracket :tournament="tournament" me-id="p0" /></section>
  </component></ClientOnly>
</template>

<style scoped>
.preview { min-width:0; }.preview-notice { padding:12px; font-size:14px; overflow-wrap:anywhere; }.tournament-preview { padding:10px; min-width:0; }
</style>
