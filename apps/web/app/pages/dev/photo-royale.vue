<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { DButton } from '@doot-games/ui'
import { defaultPhotoRoyale, type PhotoRoyaleView, type PhotoStage, type PhotoVote } from '@doot-games/sdk'
import { PhotoRoyaleDuel, PhotoRoyaleFrame, PhotoRoyaleBracket } from '@doot-games/games'

if (!import.meta.dev) throw createError({ statusCode: 404 })
definePageMeta({ layout: false })
const stage = ref<PhotoStage>('upload')
const number = ref(0)
const phone = ref(false)
const pictures = ref<[string, string]>(['', ''])
const steps: PhotoVote[] = [
  { name: 'Felix', side: 'B', weight: 1 }, { name: 'Lisa', side: 'A', weight: 1 },
  { name: 'Anna', side: 'B', weight: 1 }, { name: 'Max', side: 'A', weight: 1 },
  { name: 'Host', side: 'A', weight: 3, host: true },
]
let timer: ReturnType<typeof setTimeout>

function sample(width: number, height: number, first: string, last: string, title: string) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, first)
  gradient.addColorStop(1, last)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#ffeeaf'
  ctx.beginPath()
  ctx.arc(width / 2, height * .38, Math.min(width, height) * .19, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#282034'
  ctx.beginPath()
  ctx.moveTo(0, height)
  ctx.lineTo(0, height * .74)
  ctx.lineTo(width * .32, height * .48)
  ctx.lineTo(width * .57, height * .82)
  ctx.lineTo(width * .78, height * .53)
  ctx.lineTo(width, height * .81)
  ctx.lineTo(width, height)
  ctx.fill()
  ctx.font = `bold ${Math.round(width * .08)}px system-ui`
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(title, width / 2, height * .91)
  return canvas.toDataURL('image/jpeg')
}
onMounted(() => { pictures.value = [sample(1000, 580, '#26415c', '#d97565', 'DÄMMERUNG'), sample(560, 780, '#333057', '#57879c', 'MONDLICHT')] })
onUnmounted(() => clearTimeout(timer))
function step() {
  if (number.value === steps.length) { stage.value = 'final'; return }
  number.value++
  timer = setTimeout(step, 850)
}
function reveal() { stage.value = 'revealing'; number.value = 0; timer = setTimeout(step, 850) }
function skip() { clearTimeout(timer); number.value = steps.length; stage.value = 'final' }
function reset() { clearTimeout(timer); number.value = 0; stage.value = 'vote' }
const view = computed<PhotoRoyaleView>(() => ({
  config: defaultPhotoRoyale(), stage: stage.value, canVote: false, cleared: false, serverNow: Date.now(),
  submitted: 2,
  completed: stage.value === 'final' ? 3 : 2, total: 3,
  host: { roster: [], entries: [], voteCount: 5 },
  duel: {
    id: 'preview', round: 'Finale', number: 3, isFinal: true, pictures: pictures.value,
    ...(['revealing', 'final'].includes(stage.value) ? { owners: ['Nora', 'Robin'], votes: steps.slice(0, number.value) } : {}),
    ...(stage.value === 'final' ? { winner: 'A' as const } : {}),
  },
  rounds: [
    { title: 'Halbfinale', matches: [
      { id: 'one', slots: ['Foto 1', 'Foto 2'], status: 'completed', winner: 'Foto 1' },
      { id: 'two', slots: ['Foto 3', 'Foto 4'], status: 'completed', winner: 'Foto 3' },
    ] },
    { title: 'Finale', matches: [{ id: 'preview', slots: ['Foto 1', 'Foto 3'], status: stage.value === 'final' ? 'completed' : 'running', winner: stage.value === 'final' ? 'Foto 1' : null }] },
  ],
}))
</script>

<template>
  <ClientOnly>
    <main class="photo-preview" :class="{ phone }">
      <PhotoRoyaleFrame>
        <h1 class="royale-title">PHOTO ROYALE</h1>
        <section v-if="stage === 'upload'" class="upload-preview">
          <h2>Finde das beste Foto in deiner Galerie.</h2>
          <strong>142 s</strong><p>2 Fotos eingereicht</p>
          <img :src="pictures[0]" alt="Beispiel für ein eingereichtes Foto" />
          <p>Dein Foto wurde eingereicht</p>
          <DButton variant="primary" @click="stage = 'vote'">Zum Duell wechseln</DButton>
        </section>
        <PhotoRoyaleDuel v-else :view="view" :remaining="20" :host="!phone" />
        <div class="royale-actions">
          <DButton v-if="stage === 'vote'" variant="primary" @click="stage = 'locked'">Abstimmung beenden</DButton>
          <DButton v-if="stage === 'locked'" variant="primary" @click="reveal">Ergebnis enthüllen</DButton>
          <DButton v-if="stage === 'revealing'" @click="skip">Enthüllung überspringen</DButton>
          <DButton v-if="stage === 'final'" @click="reset">Vorschau neu starten</DButton>
          <DButton :aria-pressed="phone" @click="phone = !phone">Handyansicht</DButton>
        </div>
        <PhotoRoyaleBracket :view="view" />
      </PhotoRoyaleFrame>
    </main>
  </ClientOnly>
</template>

<style scoped>
.photo-preview { width:min(1400px,100%); box-sizing:border-box; margin:auto; padding:10px }
.photo-preview.phone { max-width:440px }
.upload-preview strong { font-size:3rem }
.upload-preview img { display:block; width:100%; max-height:45vh; object-fit:contain; background:#101010 }
</style>
