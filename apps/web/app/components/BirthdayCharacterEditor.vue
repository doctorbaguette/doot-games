<script setup lang="ts">
import { computed, ref } from 'vue'
import { MAX_BIRTHDAY_CHARACTERS, type BirthdayCharacter } from '@doot-games/sdk'
import { BirthdayPortrait } from '@doot-games/ui'
import { executionId } from '../utils/birthdayBoard'
import { boardImageName, boardImageNameKey, boardImageType, uploadBoardMedia } from '../utils/boardMediaUpload'

const roster = defineModel<BirthdayCharacter[]>()
const props = defineProps<{ signedIn: boolean }>()
const emit = defineEmits<{ importing: [active: boolean] }>()
const items = computed(() => roster.value ?? [])
const busy = ref(false)
const message = ref('')
const full = computed(() => items.value.length >= MAX_BIRTHDAY_CHARACTERS)
const characterName = (fileName: string) => boardImageName(fileName).slice(0, 80) || 'Charakter'
const hasName = (name: string) => items.value.some(item => boardImageNameKey(item.name) === boardImageNameKey(name))

function add(asset: { id: string; name: string }) {
  const name = characterName(asset.name)
  if (full.value) return false
  if (hasName(name) || items.value.some(item => item.imageId === asset.id)) {
    message.value = `${name} oder dieses Bild ist bereits im Board vorhanden.`
    return false
  }
  roster.value = [...items.value, { id: executionId(), name, imageId: asset.id }]
  return true
}
function move(index: number, step: number) {
  const next = [...items.value]
  const to = index + step
  if (to < 0 || to >= next.length) return
  const item = next[index]!
  next[index] = next[to]!
  next[to] = item
  roster.value = next
}
async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  if (busy.value || !props.signedIn) return
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length) return
  const failed: string[] = []
  let added = 0
  let skipped = 0
  busy.value = true
  message.value = ''
  emit('importing', true)
  try {
    for (const file of files) {
      const type = boardImageType(file)
      if (!type || full.value || hasName(characterName(file.name))) { skipped++; continue }
      try {
        const asset = await uploadBoardMedia(file, type, true)
        if (add({ ...asset, name: file.name })) added++
        else skipped++
      }
      catch { failed.push(file.name) }
    }
    message.value = [
      `${added} hinzugefügt.`,
      ...(failed.length ? [`Upload fehlgeschlagen für ${failed.join(', ')}.`] : []),
      ...(skipped ? [`${skipped} übersprungen (vorhanden, Bildformat oder Charakterlimit).`] : []),
    ].join(' ')
  } finally { busy.value = false; emit('importing', false) }
}
</script>

<template>
  <details class="character-editor">
    <summary>Spielercharaktere · {{ items.length }}</summary>
    <div class="editor-tools">
      <label class="upload-label">Charakterbilder hochladen
        <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" :disabled="!signedIn || busy || full" @change="upload" />
      </label>
      <label class="upload-label">Avatar-Ordner importieren
        <input type="file" webkitdirectory multiple :disabled="!signedIn || busy || full" @change="upload" />
      </label>
      <BoardMediaPicker v-if="signedIn && !full && !busy" selection-only trigger-label="Charakter aus Mediathek hinzufügen" @picked="add" />
    </div>
    <p v-if="busy" role="status">Charakterbilder werden hochgeladen …</p>
    <p v-else-if="message" role="status">{{ message }}</p>
    <p v-else-if="!items.length">Ohne eigene Charaktere spielen alle mit ihren Initialen.</p>
    <ul class="character-grid">
      <li v-for="(character, index) in items" :key="character.id">
        <BirthdayPortrait :name="character.name" :image="`/api/media/${character.imageId}/image`" :size="112" />
        <label>Charaktername<input v-model="character.name" maxlength="80" required :disabled="busy" /></label>
        <BoardMediaPicker v-if="signedIn && !busy" selection-only trigger-label="Charakterbild austauschen" @picked="asset => character.imageId = asset.id" />
        <div class="character-actions">
          <button type="button" :disabled="index === 0 || busy" :aria-label="`${character.name} nach vorn`" @click="move(index, -1)">↑</button>
          <button type="button" :disabled="index === items.length - 1 || busy" :aria-label="`${character.name} nach hinten`" @click="move(index, 1)">↓</button>
          <button type="button" :disabled="busy" :aria-label="`${character.name} entfernen`" @click="roster = items.filter(item => item.id !== character.id)">Entfernen</button>
        </div>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.character-editor { margin-block:14px; padding:12px; border:1px solid var(--line); border-radius:10px }
summary { font-size:1.05rem; font-weight:800; cursor:pointer }
.editor-tools,.character-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:end }
.editor-tools { margin-top:12px }
label { display:grid; gap:4px; min-width:0 }
input { width:100%; min-width:0; box-sizing:border-box; font:inherit; padding:8px; border:1px solid var(--line); border-radius:6px; background:var(--surface); color:var(--ink) }
p { overflow-wrap:anywhere }
.character-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(150px,100%),1fr)); gap:10px; list-style:none; padding:0; margin:12px 0 0 }
.character-grid li { display:grid; justify-items:start; gap:8px; min-width:0; background:var(--surface-2); border:1px solid var(--line); border-radius:8px; padding:8px }
.character-grid li label { width:100% }
.character-actions button { min-height:40px; padding:4px 8px; border:1px solid var(--line); border-radius:6px; color:inherit; background:var(--surface); font:inherit }
.character-actions button:disabled { opacity:.5 }
.character-editor :deep(.btn) { white-space:normal; min-height:44px }
</style>
