<script setup lang="ts">
import { computed, ref } from 'vue'
import { TierMatchBoard } from '@doot-games/games'
import { tierMatchTiers, type BoardTierMatch, type TierMatchAssignments } from '@doot-games/sdk'
import { executionId } from '../utils/birthdayBoard'
import { matchTierMatchImages, readTierMatchFolder, tierMatchMediaType } from '../utils/tierMatchImport'
import { uploadBoardMedia } from '../utils/boardMediaUpload'

const config = defineModel<BoardTierMatch>({ required: true })
const props = defineProps<{ importState: (busy: boolean) => void }>()
const busy = ref(false)
const replaceImages = ref(false)
const message = ref('')
const objects = computed(() => config.value.objects.map(object => ({
  id: object.id, name: object.name, image: object.imageId ? `/api/media/${object.imageId}/image` : '',
})))
const assignments = computed<TierMatchAssignments>(() => Object.fromEntries(config.value.objects.flatMap(object =>
  object.tier ? [[object.id, object.tier]] : [])))
function assign(value: TierMatchAssignments) {
  for (const object of config.value.objects) object.tier = Object.hasOwn(value, object.id) ? value[object.id] : undefined
}

async function importFolder(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length || busy.value) return
  busy.value = true
  props.importState(true)
  message.value = ''
  const target = config.value
  try {
    if (target.objects.length) {
      const matches = matchTierMatchImages(files, target.objects)
      const library = new Set((await $fetch<{ id: string }[]>('/api/media')).map(asset => asset.id))
      const pending = matches.filter(({ object }) => replaceImages.value || !object.imageId || !library.has(object.imageId))
      const failures: string[] = []
      let linked = 0
      for (const { object, file } of pending) {
        if (!file) { failures.push(object.name); continue }
        try {
          const asset = await uploadBoardMedia(file, tierMatchMediaType(file), true)
          if (asset.id === target.revealImageId) { failures.push(object.name); continue }
          object.imageId = asset.id
          linked++
        } catch { failures.push(object.name) }
      }
      message.value = [
        `${linked} ${linked === 1 ? 'Bild' : 'Bilder'} zugeordnet.`,
        ...(failures.length ? [`Keine eindeutigen, gültigen Bilder für ${failures.join(', ')}.`] : []),
        ...(linked ? ['Jetzt das Board speichern.'] : []),
      ].join(' ')
      return
    }
    const { objects, reference } = await readTierMatchFolder(files)
    const images = new Set(objects.map(object => object.file))
    if (reference) images.add(reference)
    const uploads = [...images].map(file => ({ file, type: tierMatchMediaType(file) }))
    const ids = new Map<File, string>()
    for (const { file, type } of uploads) {
      message.value = `Bilder werden importiert (${ids.size}/${uploads.length}) …`
      const result = await uploadBoardMedia(file, type)
      ids.set(file, result.id)
    }
    target.objects = objects.map(({ file, ...object }) => ({ ...object, imageId: ids.get(file)! }))
    target.revealImageId = reference ? ids.get(reference) : undefined
    message.value = `${objects.length} Objekte importiert. Jetzt das Board speichern.`
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'Import fehlgeschlagen.'
  } finally {
    busy.value = false
    props.importState(false)
  }
}
</script>

<template>
  <fieldset class="tier-editor" :disabled="busy">
    <label>Spieltitel<input v-model="config.title" required maxlength="120" /></label>
    <label>Beschreibung<textarea v-model="config.description" maxlength="2000" rows="2" /></label>
    <label>Aufgabenstellung<textarea v-model="config.prompt" required maxlength="2000" rows="2" /></label>
    <label>Zeitlimit in Sekunden<input v-model.number="config.timer" required type="number" min="5" max="600" /></label>
    <label>{{ objects.length ? 'Bilderordner zuordnen' : 'Tierlist-Ordner importieren' }}<input type="file" webkitdirectory multiple @change="importFolder" /></label>
    <template v-if="objects.length">
      <p>Dateinamen aus der Charakter-ID oder dem Charakternamen bilden, zum Beispiel <code>Eric Cartman.png</code>.</p>
      <label class="replace-images"><input v-model="replaceImages" type="checkbox" /> Vorhandene Bilder bei eindeutiger Zuordnung ersetzen</label>
    </template>
    <p v-if="message" role="status">{{ message }}</p>
    <h3>Geheime Lösung</h3>
    <TierMatchBoard v-if="objects.length" :objects="objects" :assignments="assignments" @update:assignments="assign" />
    <details v-for="(object, index) in config.objects" :key="object.id">
      <summary>{{ object.name || `Objekt ${index + 1}` }} · {{ object.tier || 'Pool' }}</summary>
      <label>Name<input v-model="object.name" maxlength="120" /></label>
      <label>Richtiges Tier
        <select v-model="object.tier"><option :value="undefined">Bilderpool</option><option v-for="tier in tierMatchTiers" :key="tier" :value="tier">{{ tier }}</option></select>
      </label>
      <BoardMediaPicker v-model="object.imageId" />
      <button type="button" class="btn btn-ghost" @click="config.objects.splice(index, 1)">Objekt entfernen</button>
    </details>
    <button type="button" class="btn btn-ghost" @click="config.objects.push({ id: executionId(), name: '' })">Objekt hinzufügen</button>
    <div><p>Optionales Bild für die Auflösung</p><BoardMediaPicker v-model="config.revealImageId" /></div>
  </fieldset>
</template>

<style scoped>
.tier-editor { display:grid; gap:10px; border:0; margin:0; padding:0; min-width:0 }
.tier-editor label { display:grid; gap:5px; min-width:0 }
.tier-editor .replace-images { display:flex; align-items:center; gap:8px }
.tier-editor .replace-images input { width:auto }
.tier-editor :is(input,textarea,select) { font:inherit; width:100%; min-width:0; box-sizing:border-box; padding:9px; border:1px solid var(--line); border-radius:6px; background:var(--surface); color:var(--ink) }
.tier-editor details { padding:8px; border:1px solid var(--line); border-radius:6px }
.tier-editor summary { overflow-wrap:anywhere; cursor:pointer }
</style>
