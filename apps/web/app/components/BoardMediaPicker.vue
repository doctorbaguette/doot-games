<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { uploadBoardMedia } from '../utils/boardMediaUpload'
type Asset = { id: string; name: string; byteSize: number }
const props = defineProps<{ modelValue?: string; triggerLabel?: string; selectionOnly?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [id: string | undefined]; picked: [asset: Asset] }>()
const assets = ref<Asset[]>([])
const dialog = ref<HTMLDialogElement>(), fileInput = ref<HTMLInputElement>()
const busy = ref(false), error = ref('')
async function load() {
  assets.value = await $fetch('/api/media', { query: location.pathname === '/boards/local-board' ? { localBoard: '1' } : {} })
}
async function open() {
  error.value = ''
  await nextTick(); dialog.value?.showModal()
  busy.value = true
  try { await load() } catch { error.value = 'Bitte mit deinem Doot-Konto anmelden, um die Mediathek zu öffnen.' }
  finally { busy.value = false }
}
function select(asset: Asset) {
  emit('update:modelValue', asset.id)
  emit('picked', asset)
  dialog.value?.close()
}
async function upload(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file || busy.value) return
  error.value = ''
  if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    error.value = 'Bitte PNG, JPEG, GIF oder WebP mit höchstens 5 MB auswählen.'; return
  }
  busy.value = true
  try {
    const result = await uploadBoardMedia(file)
    await load()
    select(assets.value.find(asset => asset.id === result.id) ?? { id: result.id, name: file.name, byteSize: file.size })
  } catch { error.value = 'Upload fehlgeschlagen. Bitte Dateiformat, Größe und Anmeldung prüfen.' }
  finally { busy.value = false; if (fileInput.value) fileInput.value.value = '' }
}
</script>

<template>
  <div class="media-picker">
    <img v-if="props.modelValue && !selectionOnly" :src="`/api/media/${props.modelValue}/image`" class="media-preview" alt="Ausgewähltes Bild" />
    <div class="media-actions"><button type="button" class="btn btn-ghost" @click="open">{{ triggerLabel ?? 'Bild aus Mediathek wählen / hochladen' }}</button><button v-if="props.modelValue && !selectionOnly" type="button" class="btn btn-ghost" @click="emit('update:modelValue', undefined)">Bild entfernen</button></div>
    <dialog ref="dialog" class="media-dialog" aria-label="Meine Mediathek">
      <header><h2>Meine Mediathek</h2><button type="button" class="btn btn-ghost" @click="dialog?.close()">Schließen</button></header>
      <p>Private, wiederverwendbare Bilder · PNG, JPEG, GIF oder WebP · maximal 5 MB pro Bild.</p>
      <label class="upload-label">Neues Bild hochladen<input ref="fileInput" type="file" accept="image/png,image/jpeg,image/gif,image/webp" :disabled="busy" @change="upload" /></label>
      <p v-if="busy" role="status">Mediathek wird geladen …</p><p v-if="error" role="alert">{{ error }}</p>
      <div class="media-grid"><button v-for="asset in assets" :key="asset.id" type="button" class="media-item" :disabled="busy" @click="select(asset)"><img :src="`/api/media/${asset.id}/image`" alt="" loading="lazy" /><span>{{ asset.name }}</span><small>{{ Math.ceil(asset.byteSize / 1024) }} KB</small></button></div>
      <p v-if="!busy && !error && !assets.length">Noch keine Bilder. Lade dein erstes Bild hoch.</p>
    </dialog>
  </div>
</template>

<style scoped>
.btn { max-width:100%; white-space:normal; overflow-wrap:anywhere; }
.media-picker { min-width:0; }.media-actions { display:flex; flex-wrap:wrap; gap:8px; }.media-preview { display:block; width:140px; max-width:100%; height:100px; object-fit:contain; border:1px solid var(--line); border-radius:10px; margin:10px 0; }.media-dialog { width:min(92vw,760px); max-height:85dvh; box-sizing:border-box; overflow:auto; border:2px solid var(--line); border-radius:18px; padding:20px; background:var(--surface); color:var(--ink); }.media-dialog::backdrop { background:#171324bb; }header { display:flex; gap:12px; justify-content:space-between; align-items:center; flex-wrap:wrap; }h2 { font-size:24px; }p { line-height:1.5; }.upload-label { display:grid; gap:8px; padding:14px 0; }input { font:inherit; max-width:100%; }.media-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(140px,100%),1fr)); gap:12px; }.media-item { display:grid; gap:8px; min-width:0; padding:10px; background:var(--surface-2); color:var(--ink); border:1px solid var(--line); border-radius:12px; font:inherit; text-align:left; cursor:pointer; }.media-item img { width:100%; height:110px; object-fit:contain; }.media-item span { overflow-wrap:anywhere; }.btn { min-height:44px; }
</style>

