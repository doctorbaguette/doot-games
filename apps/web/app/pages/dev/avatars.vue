<script setup lang="ts">
import { computed, provide, ref } from 'vue'
import { BIRTHDAY_IDENTITIES, BirthdayPlayerIdentity, Leaderboard } from '@doot-games/ui'
import { demoCharacters } from '../../utils/birthdayAvatarPreview'
import type { CharacterAssignments } from '../../utils/birthdayCharacters'

if (!import.meta.dev) throw createError({ statusCode: 404 })
definePageMeta({ layout: false })
const players = [
  { id: 'mika', name: 'Mika', score: 500 }, { id: 'lea', name: 'Lea', score: 375 },
  { id: 'sam', name: 'Sam', score: 250 }, { id: 'alex', name: 'Alex', score: 125 },
]
const assignments = ref<CharacterAssignments>({ mika: 'pilot', lea: 'synth' })
const choices = new Map(demoCharacters.map(character => [character.id, character]))
provide(BIRTHDAY_IDENTITIES, computed(() => new Map(Object.entries(assignments.value).flatMap(([id, assigned]) => {
  const character = assigned && choices.get(assigned)
  return character ? [[id, character] as const] : []
}))))
</script>

<template>
  <ClientOnly>
  <main class="avatar-preview">
    <BirthdayCharacterPicker :choices="demoCharacters" :assignments="assignments" :players="players" player-id="sam"
      @confirm="assignments = { ...assignments, sam: $event }" />
    <div class="sample-views">
      <section>
        <h2>Duell</h2>
        <div class="duel">
          <BirthdayPlayerIdentity id="mika" name="Mika" size="large" show-character />
          <b>VS</b>
          <BirthdayPlayerIdentity id="sam" name="Sam" size="large" show-character />
        </div>
      </section>
      <section>
        <h2>Gewinner</h2>
        <BirthdayPlayerIdentity class="champion" id="mika" name="Mika" size="large" :points="500" show-character />
      </section>
      <section>
        <h2>Rangliste</h2>
        <Leaderboard :entries="players" :max="4" />
      </section>
    </div>
  </main>
  </ClientOnly>
</template>

<style scoped>
.avatar-preview { min-height:100dvh; display:grid; grid-template-columns:minmax(0,1.3fr) minmax(0,1fr); align-content:start; align-items:start; gap:14px; padding:clamp(10px,2.4vw,36px); background:#10151d; color:#f4f6fb; --surface-2:#252e3d; --ink:#f4f6fb; --mute:#c1cde0; --line-soft:#536278; --c1:#ffdf91; --c5:#b8e4ff }
.sample-views { display:grid; gap:12px; min-width:0 }
.sample-views section { padding:clamp(10px,2vw,20px); border-radius:12px; background:#19222f }
h2 { color:inherit; margin:0 0 12px; font:850 clamp(1.05rem,2vw,1.7rem) system-ui,sans-serif }
.duel { display:flex; flex-wrap:wrap; align-items:center; gap:8px 18px; justify-content:space-between }
.duel b { color:#ffdf91 }
.champion { width:100%; color:#ffdf91 }
@media(max-width:820px) { .avatar-preview { grid-template-columns:minmax(0,1fr) } }
@media(max-width:390px) { .duel { display:grid; justify-content:center; justify-items:center } }
</style>
