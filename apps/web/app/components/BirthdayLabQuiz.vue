<script setup lang="ts">
import { BirthdayPlayerIdentity } from '@doot-games/ui'
import type { BirthdayCharacters, CharacterAssignments } from '../utils/birthdayCharacters'

const props = defineProps<{
  players: { id: string; name: string; submitted: boolean; score: number }[]
  characters: BirthdayCharacters['choices']
  assignments: CharacterAssignments
  playerId: string
  visible: boolean
  initialReveal: boolean
  showImage: boolean
  compactSubmissions: boolean
}>()
const question = 'Was ergeben zwei gegenüberliegende Seiten eines Spielwürfels zusammen?'
const answers = ['Sechs', 'Sieben', 'Acht', 'Neun']
const correct = 1
const countdown = 24
const remaining = ref(countdown)
const running = ref(false)
const revealed = ref(props.initialReveal)
const choice = ref<number>()
const submitted = ref(false)
const quizHeading = ref<HTMLElement>()
const revealHeading = ref<HTMLElement>()
const answerCount = computed(() => props.players.filter(player => hasSubmitted(player)).length)
const submittedIds = ref<string[]>([])
const submittedPlayers = computed(() => submittedIds.value.flatMap(id =>
  props.players.filter(player => player.id === id),
))
watch(() => props.players.filter(hasSubmitted).map(player => player.id), ids => {
  const previous = submittedIds.value
  submittedIds.value = [
    ...previous.filter(id => ids.includes(id)),
    ...ids.filter(id => !previous.includes(id)),
  ]
}, { immediate: true })
const timing = computed(() => `0:${String(remaining.value).padStart(2, '0')}`)
let interval: ReturnType<typeof setInterval> | undefined

function hasSubmitted(player: { id: string; submitted: boolean }) {
  return player.submitted || (player.id === props.playerId && submitted.value)
}
function stopTimer() {
  clearInterval(interval)
  running.value = false
}
function toggleTimer() {
  if (running.value) { stopTimer(); return }
  if (!remaining.value || revealed.value) return
  running.value = true
  interval = setInterval(() => {
    remaining.value--
    if (!remaining.value) stopTimer()
  }, 1000)
}
function confirmAnswer() {
  if (choice.value !== undefined && remaining.value && !revealed.value) submitted.value = true
}
async function reveal() {
  stopTimer()
  revealed.value = true
  await nextTick()
  revealHeading.value?.focus()
}
async function reset() {
  stopTimer()
  remaining.value = countdown
  revealed.value = false
  choice.value = undefined
  submitted.value = false
  await nextTick()
  quizHeading.value?.focus()
}
watch(() => props.visible, visible => { if (!visible) stopTimer() })
onScopeDispose(stopTimer)
</script>

<template>
  <section class="lab-stage lab-quiz-stage" aria-labelledby="lab-quiz-title">
    <header class="lab-quiz-heading">
      <h1 id="lab-quiz-title" ref="quizHeading" class="lab-title" tabindex="-1">BRAINS</h1>
      <div v-if="!revealed" class="lab-clock" role="timer" :aria-label="`${remaining} Sekunden verbleibend`">
        <span>Restzeit</span><strong>{{ timing }}</strong>
      </div>
      <strong v-else class="lab-clock">Auflösung</strong>
    </header>
    <div class="lab-question" :class="{ 'lab-question-image': showImage }">
      <h2>{{ question }}</h2>
      <figure v-if="showImage" class="lab-dice" aria-label="Abbildung eines Spielwürfels" role="img">
        <div class="lab-die" aria-hidden="true">
          <div class="lab-die-side lab-die-front"><i v-for="dot in 5" :key="dot"></i></div>
          <div class="lab-die-side lab-die-top"><i></i></div>
          <div class="lab-die-side lab-die-right"><i v-for="dot in 3" :key="dot"></i></div>
        </div>
      </figure>
    </div>
    <div class="lab-responses">
      <div v-if="revealed" class="lab-reveal">
        <h3 ref="revealHeading" tabindex="-1">Richtig ist {{ answers[correct] }}!</h3>
        <p>Die gegenüberliegenden Paare sind 1 + 6, 2 + 5 und 3 + 4.</p>
      </div>
      <div class="lab-answers" role="group" aria-label="Antwortmöglichkeiten">
        <button v-for="(answer, i) in answers" :key="answer" type="button" class="lab-answer"
          :class="{ 'lab-answer-correct': revealed && i === correct }"
          :aria-pressed="choice === i" :disabled="revealed || submitted || !remaining" @click="choice = i">
          <span aria-hidden="true">{{ 'ABCD'[i] }}</span><strong>{{ answer }}</strong>
          <small v-if="revealed && i === correct">Richtig</small>
        </button>
      </div>
      <p v-if="submitted && !revealed" class="lab-confirmed" role="status">Antwort abgegeben</p>
    </div>
    <section v-if="compactSubmissions" class="lab-quiz-notifications" aria-labelledby="lab-quiz-status">
      <h2 id="lab-quiz-status" class="lab-quiz-notification" aria-live="polite">{{ answerCount }} von {{ players.length }} abgegeben</h2>
      <TransitionGroup tag="ul" name="lab-notification" class="lab-quiz-notification-list">
        <li v-for="player in submittedPlayers" :key="player.id" class="lab-quiz-notification">{{ player.name }}</li>
      </TransitionGroup>
    </section>
    <section v-else class="lab-quiz-progress" aria-labelledby="lab-quiz-status">
      <h2 id="lab-quiz-status" aria-live="polite">{{ answerCount }} von {{ players.length }} abgegeben</h2>
      <ul>
        <li v-for="player in players" :key="player.id">
          <BirthdayPlayerIdentity :id="player.id" :name="player.name" :size="46" always
            :character="characters.find(character => character.id === assignments[player.id])" />
          <strong class="lab-score" :aria-label="`${player.score} Punkte`">{{ player.score }}</strong>
          <small :class="{ 'lab-answer-sent': hasSubmitted(player) }">{{ hasSubmitted(player) ? 'Abgegeben' : 'Offen' }}</small>
        </li>
      </ul>
    </section>
    <div class="lab-quiz-commands">
      <button v-if="revealed" type="button" class="lab-button" @click="reset">Runde zurücksetzen</button>
      <template v-else>
        <button type="button" class="lab-button" :disabled="choice === undefined || !remaining || submitted" @click="confirmAnswer">Antwort abgeben</button>
        <button type="button" class="lab-button lab-button-secondary" :disabled="!remaining" @click="toggleTimer">
          {{ running ? 'Countdown pausieren' : 'Countdown starten' }}
        </button>
        <button type="button" class="lab-button lab-button-secondary" @click="reveal">Auflösen</button>
      </template>
    </div>
  </section>
</template>
