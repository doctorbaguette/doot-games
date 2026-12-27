<script setup lang="ts">
import { computed, ref } from 'vue'
import { boardStarRatingSchema, type BoardStarRating } from '@doot-games/sdk'
import { emptyRatingFilm } from '../utils/starRatingPreset'

const config = defineModel<BoardStarRating>({ required: true })
const emit = defineEmits<{ imported: [title: string] }>()
const active = ref(0)
const importError = ref('')
const film = computed(() => config.value.films[active.value])
const steps = Array.from({ length: 10 }, (_, i) => i + 1)
const text = (step: number) => (step / 2).toLocaleString('de-DE', { minimumFractionDigits: 1 })
function add() {
  config.value.films.push(emptyRatingFilm())
  active.value = config.value.films.length - 1
}
function move(offset: number) {
  const next = active.value + offset
  if (next < 0 || next >= config.value.films.length) return
  const [selected] = config.value.films.splice(active.value, 1)
  if (selected) config.value.films.splice(next, 0, selected)
  active.value = next
}
function remove() {
  if (config.value.films.length <= 1) return
  config.value.films.splice(active.value, 1)
  active.value = Math.min(active.value, config.value.films.length - 1)
}
async function importPreset(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  importError.value = ''
  try {
    if (file.size > 2 * 1024 * 1024) throw new Error('Datei ist zu groß.')
    config.value = boardStarRatingSchema.parse(JSON.parse(await file.text()))
    active.value = 0
    emit('imported', config.value.title)
  } catch {
    importError.value = 'Die Datei enthält keine gültige STAR-RATING-Vorlage.'
  } finally { input.value = '' }
}
</script>

<template>
  <div class="star-editor">
    <label>Spielinhalt durch lokale JSON-Vorlage ersetzen<input type="file" accept=".json,application/json" @change="importPreset" /></label>
    <p v-if="importError" role="alert">{{ importError }}</p>
    <label>Spieltitel<input v-model="config.title" maxlength="120" required /></label>
    <label>Fragestellung<input v-model="config.question" maxlength="500" required /></label>
    <label>Antwortzeit in Sekunden<input v-model.number="config.timer" type="number" min="5" max="600" required /></label>
    <p v-if="config.films.some(item => item.rating === null)" role="status">Entwurf: Ergänze alle richtigen Sternebewertungen, bevor du das Spiel startest.</p>
    <label>Film bearbeiten
      <select v-model="active">
        <option v-for="(item, index) in config.films" :key="index" :value="index">{{ index + 1 }}. {{ item.title }}{{ item.rating === null ? ' · Lösung fehlt' : '' }}</option>
      </select>
    </label>
    <div class="star-editor-actions">
      <button type="button" class="btn" :disabled="active === 0" @click="move(-1)">Nach oben</button>
      <button type="button" class="btn" :disabled="active === config.films.length - 1" @click="move(1)">Nach unten</button>
      <button type="button" class="btn" :disabled="config.films.length >= 50" @click="add">Film hinzufügen</button>
      <button type="button" class="btn" :disabled="config.films.length <= 1" @click="remove">Film entfernen</button>
    </div>
    <template v-if="film">
      <label>Filmtitel<input v-model="film.title" maxlength="200" required /></label>
      <label>Erscheinungsjahr<input :value="film.year ?? ''" type="number" min="1800" max="2200"
        @input="film.year = ($event.target as HTMLInputElement).valueAsNumber || null" /></label>
      <BoardMediaPicker v-model="film.imageId" trigger-label="Filmposter aus Mediathek wählen / hochladen" />
      <label>Richtige Sternebewertung
        <select v-model="film.rating" :aria-invalid="film.rating === null">
          <option :value="null">Lösung fehlt</option>
          <option v-for="step in steps" :key="step" :value="step">{{ text(step) }} Sterne</option>
        </select>
      </label>
      <label>Filmtrivia<textarea v-model="film.moderation.trivia" maxlength="4000" rows="2" /></label>
      <label>Persönliche Fakten<textarea v-model="film.moderation.personal" maxlength="4000" rows="2" /></label>
      <label>Private Moderationsnotizen<textarea v-model="film.moderation.notes" maxlength="4000" rows="3" /></label>
      <fieldset>
        <legend>Sichtungshistorie</legend>
        <div v-for="(viewing, index) in film.moderation.viewings" :key="index" class="star-viewing">
          <label>Sichtungsdatum<input v-model="viewing.date" placeholder="TT.MM.JJJJ" pattern="[0-9]{2}\.[0-9]{2}\.[0-9]{4}" required /></label>
          <label>Frühere Bewertung
            <select v-model="viewing.rating"><option :value="null">Ohne Bewertung</option>
              <option v-for="step in steps" :key="step" :value="step">{{ text(step) }} Sterne</option>
            </select>
          </label>
          <label class="rewatch"><input v-model="viewing.rewatch" type="checkbox" /> Rewatch</label>
          <button type="button" class="btn" @click="film.moderation.viewings.splice(index, 1)">Sichtung entfernen</button>
        </div>
        <button type="button" class="btn" :disabled="film.moderation.viewings.length >= 100"
          @click="film.moderation.viewings.push({ date: '', rating: null, rewatch: false })">Sichtung hinzufügen</button>
      </fieldset>
    </template>
  </div>
</template>

<style scoped>
.star-editor,.star-editor label,.star-editor fieldset { display:grid; gap:8px }
.star-editor input:not([type=checkbox]),.star-editor select,.star-editor textarea { width:100%; min-width:0 }
.star-editor-actions { display:flex; flex-wrap:wrap; gap:5px }
.star-viewing { display:grid; gap:4px; padding:8px; border:1px solid var(--line); border-radius:8px }
.star-viewing .rewatch { display:flex; align-items:center }
</style>
