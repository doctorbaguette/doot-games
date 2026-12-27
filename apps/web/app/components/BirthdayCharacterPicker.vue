<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { BirthdayPortrait } from '@doot-games/ui'
import type { BirthdayCharacters } from '../utils/birthdayCharacters'

const props = defineProps<{
  choices: BirthdayCharacters['choices']; assignments: BirthdayCharacters['assignments']
  players: { id: string; name: string }[]; playerId: string; disabled?: boolean; waiting?: boolean; error?: string
}>()
const emit = defineEmits<{ confirm: [id: string | null]; preview: [id: string | null] }>()
const selected = ref<string | null>(props.assignments[props.playerId] ?? null)
const owners = computed(() => new Map(Object.entries(props.assignments).flatMap(([player, character]) =>
  character && player !== props.playerId ? [[character, player] as const] : [])))
const names = computed(() => new Map(props.players.map(player => [player.id, player.name])))
function ownerName(characterId: string) {
  const ownerId = owners.value.get(characterId)
  return ownerId ? names.value.get(ownerId) : undefined
}
function characterLabel(choice: BirthdayCharacters['choices'][number]) {
  if (!owners.value.has(choice.id)) return choice.name
  const owner = ownerName(choice.id)
  return owner ? `${choice.name}, vergeben an ${owner}` : `${choice.name}, vergeben`
}
watch(owners, next => { if (selected.value && next.has(selected.value)) selected.value = null })
watch(selected, id => emit('preview', id))
function confirmInitials() {
  selected.value = null
  emit('confirm', null)
}
</script>

<template>
  <section class="fighter-picker" aria-label="Charakterauswahl">
    <h1>CHOOSE YOUR FIGHTER</h1>
    <div class="fighter-grid">
      <button v-for="choice in choices" :key="choice.id" type="button" class="fighter-tile"
        :class="{ taken: owners.has(choice.id) }" :aria-label="characterLabel(choice)" :aria-pressed="selected === choice.id"
        :disabled="owners.has(choice.id) || waiting" @click="selected = choice.id">
        <BirthdayPortrait :id="choice.id" :name="choice.name" :image="choice.image" :size="64" />
        <small v-if="owners.has(choice.id)" class="fighter-owner">{{ ownerName(choice.id) ?? 'Vergeben' }}</small>
        <span v-else-if="selected === choice.id" class="fighter-mark" aria-hidden="true"></span>
      </button>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-else-if="waiting" role="status">Der Host bestätigt deine Auswahl …</p>
    <div class="fighter-actions">
      <button type="button" class="confirm" :disabled="disabled || waiting || !selected || owners.has(selected)" @click="emit('confirm', selected)">Charakter bestätigen</button>
      <button type="button" :disabled="disabled || waiting" @click="confirmInitials">Mit Initialen spielen</button>
    </div>
  </section>
</template>

<style scoped>
.fighter-picker { display:grid; gap:10px; padding:var(--fighter-padding, 8px); border-radius:var(--fighter-radius, 5px); background:var(--fighter-surface, #141a23); color:var(--fighter-ink, #f4f6fb); min-width:0 }
h1 { margin:0; color:#f4f6fb; font:900 clamp(1.3rem,4vw,2.75rem)/1.05 system-ui,sans-serif; letter-spacing:.025em }
.fighter-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,var(--fighter-width,70px)),1fr)); gap:var(--fighter-gap, 4px) }
.fighter-tile { position:relative; display:grid; place-items:center; aspect-ratio:1; min-width:0; min-height:44px; padding:0; overflow:hidden; background:var(--fighter-tile, #253344); border:1px solid var(--fighter-line, #616f83); border-radius:var(--fighter-radius, 5px); color:inherit; font:inherit; cursor:pointer }
.fighter-tile :deep(.birthday-portrait) { width:100%; height:100%; min-width:0; overflow:hidden }
.fighter-tile :deep(img) { border:0; border-radius:0 }
.fighter-tile :deep(.ava) { max-width:100%; max-height:100% }
.fighter-tile[aria-pressed="true"] { border-color:var(--fighter-selection, #ffe097) }
.fighter-tile[aria-pressed="true"]::after { position:absolute; inset:0; border:3px solid var(--fighter-selection, #ffe097); content:""; pointer-events:none }
.fighter-tile:focus-visible { z-index:1; outline:3px solid var(--fighter-focus, #fff); outline-offset:1px }
.fighter-tile.taken { cursor:default }
.fighter-tile.taken :deep(.birthday-portrait) { opacity:.64; filter:grayscale(.8) }
.fighter-owner { position:absolute; inset:auto 0 0; padding:3px 4px; background:#111827; color:#fff; font-size:clamp(.65rem,2.7vw,.9rem); font-weight:750; line-height:1.2; overflow-wrap:anywhere }
.fighter-mark { position:absolute; top:5px; right:5px; display:grid; place-items:center; inline-size:22px; block-size:22px; background:var(--fighter-selection,#ffe097); color:#18121b }
.fighter-mark::before { width:6px; height:10px; border:solid currentColor; border-width:0 2px 2px 0; content:""; transform:translateY(-1px) rotate(45deg) }
@media(hover:hover) { .fighter-tile:not(:disabled):hover { border-color:var(--fighter-selection,#ffe097) } }
.fighter-actions { display:flex; flex-wrap:wrap; gap:8px }
.fighter-actions button { min-height:46px; border:1px solid #697b90; border-radius:8px; padding:6px 12px; background:#252f3f; color:#f4f6fb; font:750 .93rem system-ui; cursor:pointer }
.fighter-actions .confirm { background:#ffdf91; color:#252014; border-color:#ffdf91 }
.fighter-actions button:disabled { background:#2b3441; color:#b5c3d5; border-color:#536278; cursor:default }
p { margin:0; color:#ffe097 }
@media(min-width:900px) { .fighter-grid { grid-template-columns:repeat(auto-fill,minmax(min(100%,var(--fighter-width,104px)),1fr)) } }
</style>
