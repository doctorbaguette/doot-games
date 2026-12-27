<script setup lang="ts">
import { BirthdayPlayerIdentity, BirthdayPortrait, QrCode } from '@doot-games/ui'
import { demoCharacters } from '../../utils/birthdayAvatarPreview'
import type { CharacterAssignments } from '../../utils/birthdayCharacters'
import '../../assets/birthday-lab/lab.css'
import '../../assets/birthday-lab/tv-stages.css'

if (!import.meta.dev) throw createError({ statusCode: 404 })
definePageMeta({ layout: false })
useHead({ title: 'Birthday Gameshow · Design-Lab', htmlAttrs: { lang: 'de' } })

const route = useRoute()
const requestUrl = useRequestURL()
const variants = [
  { id: 'a', title: 'Classic', full: 'TV-Show Classic' },
  { id: 'b', title: 'Competition', full: 'Modern Competition' },
  { id: 'c', title: 'Videogame', full: 'Videogame Show' },
] as const
const scenes = [
  { id: 'lobby', label: 'Lobby' },
  { id: 'charaktere', label: 'Charaktere' },
  { id: 'board', label: 'Board' },
  { id: 'quiz', label: 'BRAINS' },
] as const
const variant = computed(() => variants.find(item => item.id === route.query.v) ?? variants[1])
const scene = computed(() => scenes.find(item => item.id === route.query.s) ?? scenes[2])
const players = [
  { id: 'mika', name: 'Mika', submitted: true, score: 12 },
  { id: 'lea', name: 'Lea', submitted: true, score: 9 },
  { id: 'sam', name: 'Sam', submitted: false, score: 6 },
  { id: 'kim', name: 'Kim', submitted: false, score: 3 },
]
const assignments = ref<CharacterAssignments>({ mika: 'pilot', lea: 'synth' })
const tentativeCharacter = ref<string | null>(null)
const playerId = 'sam'
const nextPicker = players[0]!
const readyCount = computed(() => players.filter(player => Object.hasOwn(assignments.value, player.id)).length)
const ownPortrait = computed(() => demoCharacters.find(character => character.id === (tentativeCharacter.value ?? assignments.value[playerId])))
function characterOf(id: string) {
  return demoCharacters.find(character => character.id === assignments.value[id])
}
function confirmCharacter(id: string | null) {
  assignments.value = { ...assignments.value, [playerId]: id }
  tentativeCharacter.value = null
}
watch(scene, () => { tentativeCharacter.value = null })

const fields = [
  { id: 'brains', title: 'Gehirn auf Sendung' },
  { id: 'potato', title: 'Kartoffel oder Kunst?', done: true },
  { id: 'tape', title: 'Kassette kaputt' },
  { id: 'map', title: 'Wo zum Kuckuck?' },
  { id: 'draw', title: 'Kritzel-Chaos' },
  { id: 'photo', title: 'Fotos im Finale' },
  { id: 'office', title: 'Tatort Büro' },
  { id: 'zoom', title: 'Zoom mal ran' },
  { id: 'food', title: 'Snack-Notstand', done: true },
  { id: 'internet', title: 'Internet kaputt' },
  { id: 'music', title: 'Bass im Keller' },
  { id: 'tier', title: 'Krone oder Tonne?' },
  { id: 'duel', title: 'Duell der Dackel' },
  { id: 'quote', title: 'Wer hat’s gesagt?' },
  { id: 'film', title: 'Film ab!' },
  { id: 'cake', title: 'Kampf um die Torte' },
]
const fieldId = ref(fields[0]!.id)
const selectedField = computed(() => fields.find(field => field.id === fieldId.value)!)
const roomCode = 'TORT'
const joinPath = computed(() => ({ query: { v: variant.value.id, s: 'charaktere' } }))
const joinUrl = computed(() => new URL(`/dev/design-lab?v=${variant.value.id}&s=charaktere`, requestUrl.origin).href)
</script>

<template>
  <main class="design-lab" :class="`lab-variant-${variant.id}`" :data-scene="scene.id" lang="de">
    <header class="lab-toolbar">
      <span class="lab-brand">Birthday <strong>Design-Lab</strong></span>
      <nav class="lab-nav lab-variants" aria-label="Designvarianten">
        <NuxtLink v-for="item in variants" :key="item.id" :to="{ query: { ...route.query, v: item.id } }"
          :aria-current="variant.id === item.id ? 'true' : undefined" :aria-label="`${item.id.toUpperCase()} · ${item.full}`">
          <strong>{{ item.id.toUpperCase() }}</strong> {{ item.title }}
        </NuxtLink>
      </nav>
      <nav class="lab-nav lab-scenes" aria-label="Ansicht">
        <NuxtLink v-for="item in scenes" :key="item.id" :to="{ query: { ...route.query, s: item.id } }"
          :aria-current="scene.id === item.id ? 'page' : undefined">{{ item.label }}</NuxtLink>
      </nav>
    </header>

    <section v-if="scene.id === 'board'" class="lab-stage lab-board-stage" aria-labelledby="lab-board-title">
      <header class="lab-heading">
        <h1 id="lab-board-title" class="lab-title">Spielwand</h1>
      </header>
      <section class="lab-scoreboard" aria-labelledby="lab-score-title">
        <h2 id="lab-score-title">Punktestand</h2>
        <ol>
          <li v-for="(player, rank) in players" :key="player.id">
            <span class="lab-rank" aria-hidden="true">{{ rank + 1 }}</span>
            <BirthdayPlayerIdentity :id="player.id" :name="player.name" :character="characterOf(player.id)" :size="48" always />
            <strong class="lab-score" :aria-label="`${player.score} Punkte`">{{ player.score }}</strong>
          </li>
        </ol>
      </section>
      <aside class="lab-board-operator">
        <div class="lab-turn">
          <BirthdayPortrait :name="nextPicker.name" :image="characterOf(nextPicker.id)?.image" :size="68" />
          <span><small>Wählt als Nächstes</small><strong>{{ nextPicker.name }}</strong></span>
        </div>
        <div class="lab-board-action">
          <p aria-live="polite">{{ selectedField.title }}</p>
          <NuxtLink v-if="selectedField.id === 'brains'" :to="{ query: { ...route.query, s: 'quiz' } }" class="lab-button">BRAINS öffnen</NuxtLink>
        </div>
      </aside>
      <ul class="lab-board" aria-label="16 Spielfelder">
        <li v-for="field in fields" :key="field.id">
          <button type="button" class="lab-field" :class="{ 'lab-field-done': field.done }" :disabled="field.done"
            :aria-pressed="fieldId === field.id" @click="fieldId = field.id">
            <span>{{ field.title }}</span>
            <small v-if="field.done">Gespielt</small>
            <small v-else-if="fieldId === field.id">Ausgewählt</small>
          </button>
        </li>
      </ul>
    </section>

    <section v-else-if="scene.id === 'charaktere'" class="lab-stage lab-fighter-stage" aria-label="Charakterauswahl">
      <BirthdayCharacterPicker :choices="demoCharacters" :assignments="assignments" :players="players" :player-id="playerId"
        @confirm="confirmCharacter" @preview="tentativeCharacter = $event" />
      <aside class="lab-portrait-feature">
        <div class="lab-portrait-art">
          <BirthdayPortrait :name="players[2]!.name" :image="ownPortrait?.image" :size="68" />
        </div>
        <div class="lab-portrait-caption">
          <strong>{{ players[2]!.name }}</strong>
          <span role="status">{{ Object.hasOwn(assignments, playerId) ? 'Bereit' : 'Wählt gerade' }}</span>
        </div>
      </aside>
    </section>

    <section v-else-if="scene.id === 'lobby'" class="lab-stage lab-lobby-stage" aria-labelledby="lab-lobby-title">
      <header class="lab-heading">
        <h1 id="lab-lobby-title" class="lab-title"><span>Birthday</span> <span>Gameshow</span></h1>
        <p>Der Host wartet auf den Start</p>
      </header>
      <div class="lab-join">
        <NuxtLink :to="joinPath" aria-label="QR-Beitritt im Design-Lab ausprobieren">
          <QrCode :value="joinUrl" :size="240" />
        </NuxtLink>
        <div><span>Raumcode</span><strong>{{ roomCode }}</strong><small>Zum Mitspielen scannen</small></div>
      </div>
      <section class="lab-roster" aria-labelledby="lab-player-count">
        <h2 id="lab-player-count">{{ players.length }} verbunden <span>· {{ readyCount }} bereit</span></h2>
        <ul>
          <li v-for="player in players" :key="player.id">
            <BirthdayPlayerIdentity :id="player.id" :name="player.name" :character="characterOf(player.id)" :size="80" always />
            <span class="lab-ready" :class="{ 'lab-ready-on': Object.hasOwn(assignments, player.id) }">
              {{ Object.hasOwn(assignments, player.id) ? 'Bereit' : 'Wählt noch' }}
            </span>
          </li>
        </ul>
      </section>
    </section>

    <BirthdayLabQuiz v-show="scene.id === 'quiz'" :players="players" :characters="demoCharacters" :assignments="assignments"
      :player-id="playerId" :visible="scene.id === 'quiz'" :initial-reveal="route.query.phase === 'reveal'"
      :show-image="route.query.bild !== 'aus'" :compact-submissions="variant.id === 'b'" />
  </main>
</template>

