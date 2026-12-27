<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { BirthdayPlayerIdentity } from '@doot-games/ui'
import { BIRTHDAY_CELLS, birthdayLeaderboard, type BirthdayBoardState, type BirthdayCellId } from '../utils/birthdayBoard'
const props = defineProps<{ state: BirthdayBoardState; host?: boolean; disabled?: boolean; presentation?: boolean; playerId?: string; progressOnly?: boolean }>()
const emit = defineEmits<{ select: [cell: BirthdayCellId]; picker: [id: string] }>()
const scores = computed(() => birthdayLeaderboard(props.state))
const grid = computed(() => props.state.board?.version === 2 ? props.state.board : null)
const categories = computed(() => props.state.board?.version === 1
  ? props.state.board.categories.map(c => ({ id: c.id, name: c.name, cells: c.cells.map(f => ({ id: f.id, category: c.name, title: f.label, value: f.value as number | undefined, description: f.description ?? '' })) }))
  : [{ id: 'prototype', name: '', cells: BIRTHDAY_CELLS.map(f => ({ ...f, value: f.value as number | undefined })) }])
const total = computed(() => grid.value ? grid.value.slots.filter(Boolean).length : categories.value.reduce((n, c) => n + c.cells.length, 0))
const mobileCategories = computed(() => props.state.board?.version === 1 ? categories.value : categories.value[0]!.cells.map(c => ({ id: c.id, name: c.category, cells: [c] })))
const ownScore = computed(() => scores.value.find(score => score.id === props.playerId)?.points ?? 0)
const winners = computed(() => props.state.completed.at(-1)?.winners ?? [])
const picker = computed(() => winners.value.find(winner => winner.id === props.state.nextPickerId))
const selectedId = ref<string | null>(null)
const selected = computed(() => grid.value
  ? grid.value.slots.find(c => c?.id === selectedId.value)
  : categories.value.flatMap(c => c.cells).find(c => c.id === selectedId.value))
const dialog = ref<HTMLDialogElement>()
const status = (id: string) => props.state.completed.some(c => c.cellId === id) ? 'Abgeschlossen' : props.state.active?.cellId === id ? 'Wird gespielt' : 'Noch offen'
async function details(id: string) { selectedId.value = id; await nextTick(); dialog.value?.showModal() }
function startSelected() { if (selected.value) emit('select', selected.value.id); dialog.value?.close() }
const played = (id: string) => props.state.completed.some(c => c.cellId === id)
</script>

<template>
  <section class="birthday-board" :class="{ presentation, 'progress-only': progressOnly }" aria-label="Birthday Gameshow Spielbrett">
    <header v-if="!progressOnly"><h1>{{ state.board?.title ?? 'Wählt eure nächste Challenge' }}</h1>
      <p class="board-progress">{{ state.completed.length }} von {{ total }} Spielen absolviert</p>
      <p v-if="playerId" class="own-score">Dein Punktestand <strong>{{ ownScore }} Punkte</strong></p>
    </header>
    <div v-if="grid" class="games-grid" aria-label="Gameshow-Board">
      <template v-for="(cell, index) in grid.slots" :key="cell?.id ?? index">
        <article v-if="cell" class="cell game-tile" :data-field-id="cell.id" :class="{ done: played(cell.id), current: state.active?.cellId === cell.id }">
          <img v-if="cell.preview" :src="cell.preview" alt="" class="game-preview" />
          <h3>{{ cell.label }}</h3>
          <strong v-if="played(cell.id)" class="status">✓ Abgeschlossen</strong>
          <strong v-else-if="state.active?.cellId === cell.id" class="status">Wird gespielt</strong>
          <button v-else-if="host && !progressOnly && !cell.description && !cell.preview" type="button" class="btn btn-primary" :disabled="disabled || !!state.active" @click="emit('select', cell.id)">Feld starten</button>
          <button v-else-if="host && !progressOnly" type="button" class="btn btn-primary" :disabled="disabled || !!state.active" @click="details(cell.id)">Auswählen</button>
          <button v-else-if="!presentation && !progressOnly && (cell.description || cell.preview)" type="button" class="btn btn-ghost" @click="details(cell.id)">Details</button>
          <span v-else class="status">Noch offen</span>
        </article>
        <div v-else class="game-tile empty" aria-label="Leeres Feld">Leer</div>
      </template>
    </div>
    <div v-else class="mobile-board" aria-label="Mobiler Board-Überblick">
      <section v-for="category in mobileCategories" :key="category.id" class="mobile-category">
        <h2 :title="category.name">{{ category.name }}</h2>
        <div class="mobile-fields">
          <button v-for="cell in category.cells" :key="cell.id" type="button" class="mobile-tile" :data-field-id="cell.id"
            :class="{ done: status(cell.id) === 'Abgeschlossen', current: state.active?.cellId === cell.id || selectedId === cell.id }"
            :aria-label="`${category.name}: ${cell.title}${cell.value !== undefined ? ', ' + cell.value : ''}. ${status(cell.id)}. Details öffnen`" @click="details(cell.id)">
            <span>{{ cell.value ?? cell.title }}</span><span v-if="status(cell.id) === 'Abgeschlossen'" class="tile-mark" aria-hidden="true">✓</span><span v-else-if="state.active?.cellId === cell.id" class="tile-mark" aria-hidden="true">●</span>
          </button>
        </div>
      </section>
    </div>
    <dialog v-if="!presentation && !progressOnly" ref="dialog" class="board-detail" aria-label="Felddetails" @close="selectedId = null">
      <template v-if="selected">
        <p class="eyebrow">{{ status(selected.id) }}</p><h2>{{ 'label' in selected ? selected.label : selected.title }}</h2>
        <img v-if="'preview' in selected && selected.preview" :src="selected.preview" alt="" class="detail-preview" />
        <p>{{ selected.description || 'Die Challenge startet, sobald der Host dieses Feld auswählt.' }}</p>
        <button v-if="host" type="button" class="btn btn-primary" :disabled="disabled || !!state.active || status(selected.id) === 'Abgeschlossen'" @click="startSelected">Feld starten</button>
        <button type="button" class="btn btn-ghost" @click="dialog?.close(); selectedId = null">Schließen</button>
      </template>
    </dialog>
    <div v-if="!grid" class="board-columns desktop-board" :class="{ prepared: !!state.board }" :style="{ '--columns': categories.length }">
      <section v-for="category in categories" :key="category.id" class="board-category">
      <h2 v-if="state.board" class="category-heading">{{ category.name }}</h2>
      <div class="cells" :class="{ stacked: !!state.board }">
      <article v-for="cell in category.cells" :key="cell.id" class="cell" :data-field-id="cell.id" :class="{ done: state.completed.some(c => c.cellId === cell.id) }">
        <p v-if="!state.board" class="category">{{ cell.category }}</p><h3>{{ cell.title }}</h3><strong v-if="cell.value !== undefined" class="field-value">{{ cell.value }}</strong><p v-if="cell.description">{{ cell.description }}</p>
        <strong v-if="state.completed.some(c => c.cellId === cell.id)" class="status">✓ Abgeschlossen</strong>
        <strong v-else-if="state.active?.cellId === cell.id" class="status">Wird gespielt</strong>
        <button v-else-if="host" type="button" class="btn btn-primary" :disabled="disabled || !!state.active" @click="emit('select', cell.id)">Feld starten</button>
        <span v-else class="status">Noch offen</span>
      </article>
      </div>
      </section>
    </div>
    <div v-if="!progressOnly && winners.length" class="next-picker" aria-label="Gewinner des letzten Spiels">
      <p>{{ winners.length === 1 ? 'Letzter Spielsieg' : 'Geteilter Spielsieg' }}</p>
      <BirthdayPlayerIdentity v-for="winner in winners" :key="winner.id" :id="winner.id" :name="winner.name" />
      <p v-if="picker && state.completed.length < total"><strong>{{ picker.name }} darf das nächste Spiel auswählen.</strong></p>
      <label v-if="host && winners.length > 1 && state.completed.length < total">Wer wählt als Nächstes?
        <select :value="picker?.id ?? ''" @change="emit('picker', ($event.target as HTMLSelectElement).value)">
          <option value="" disabled>Spieler auswählen</option>
          <option v-for="winner in winners" :key="winner.id" :value="winner.id">{{ winner.name }}</option>
        </select>
      </label>
    </div>
    <p v-if="!progressOnly && total > 0 && state.completed.length === total" role="status">{{ !state.board ? 'Alle drei Felder sind gespielt.' : `Alle ${total} Felder sind gespielt.` }} Die Gameshow ist abgeschlossen!</p>
    <section v-if="!progressOnly" class="standings" aria-label="Session-Gesamtwertung"><h2>Session-Gesamtwertung</h2>
      <ol v-if="scores.length"><li v-for="(score, i) in scores" :key="score.id"><BirthdayPlayerIdentity :id="score.id" :name="score.name" :place="i + 1" :size="i === 0 ? 46 : 32" /><strong>{{ score.points }} Punkte</strong></li></ol>
      <p v-else>Noch keine Gameshow-Punkte.</p>
    </section>
  </section>
</template>

<style scoped>
.birthday-board { width:100%; padding:clamp(16px,3vw,40px); box-sizing:border-box; }
.mobile-board { display:none; }.board-detail { width:min(90vw,480px); max-height:80dvh; overflow:auto; box-sizing:border-box; border:2px solid var(--line); border-radius:18px; padding:22px; background:var(--surface); color:var(--ink); }.board-detail::backdrop { background:#171324aa; }.board-detail h2,.board-detail p { overflow-wrap:anywhere; }.board-detail p { line-height:1.6; }.board-detail button { min-height:44px; margin:8px 8px 0 0; }
header { text-align:center; margin-bottom:28px; }h1 { font-size:clamp(26px,4vw,48px); margin:10px 0; }
.eyebrow,.category { font-weight:900; letter-spacing:.15em; }.eyebrow { font-size:12px; color:var(--ink-soft); }
.cells { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:18px; }
.prepared { display:grid; grid-template-columns:repeat(var(--columns),minmax(150px,1fr)); gap:14px; overflow-x:auto; padding:4px; }.board-category { min-width:0; }.category-heading { text-align:center; overflow-wrap:anywhere; font-size:20px; margin:0 0 14px; }.cells.stacked { grid-template-columns:1fr; gap:12px; }.stacked .cell { padding:16px 10px; min-height:150px; }.field-value { font-size:24px; }
.cell { display:flex; flex-direction:column; align-items:center; gap:12px; padding:28px 20px; text-align:center; border:2px solid #8d72f8; border-radius:18px; background:linear-gradient(135deg,var(--surface-2),var(--surface)); }
.cell h3,.cell p { margin:0; }.cell h3 { overflow-wrap:anywhere; }.cell p:not(.category) { flex:1; line-height:1.6; color:var(--ink-soft); }.category { color:#977cfc; font-size:22px; }
.cell.done { border-color:#28b991; }.status { padding:12px; }.done .status { color:#28b991; }
.standings { margin:28px auto 0; max-width:700px; }.standings ol { list-style:none; padding:0; }.standings li { display:flex; justify-content:space-between; gap:16px; padding:10px; border-bottom:1px solid var(--line); }.standings li span { overflow-wrap:anywhere; min-width:0; }.standings strong { flex-shrink:0; }.rule { font-size:12px; color:var(--ink-soft); }
.games-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px }
.game-tile { position:relative; isolation:isolate; justify-content:center; min-height:86px; gap:6px; padding:10px; border:1px solid var(--line); border-radius:10px; background:var(--surface-2); overflow:hidden; min-width:0 }
.game-tile h3 { font-size:clamp(1rem, 1.65vw, 1.7rem); line-height:1.15 }
.game-tile .status { padding:0; font-size:.8em }
.game-tile.done { background:#17322d; color:#f0fffa }
.game-tile.current { outline:3px solid #e8ba6e; background:#392e20 }
.game-tile.empty { display:grid; place-items:center; border-style:dashed; color:var(--ink-soft) }
.game-tile:has(.game-preview) { background:#0b0e13; color:#fff }
.game-preview { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:.34; z-index:-1 }
.detail-preview { display:block; max-width:100%; max-height:35dvh; object-fit:contain }
.board-progress,.own-score { margin:.4em 0; color:var(--ink-soft) }
.next-picker { display:flex; align-items:center; flex-wrap:wrap; justify-content:center; gap:10px; margin:16px auto 0 }
.next-picker select { margin-left:.5em; max-width:100%; color:var(--ink); background:var(--surface-2); padding:6px; font:inherit }
.progress-only { padding:8px 0 }
.progress-only .game-tile { min-height:56px }
.progress-only .game-tile h3 { font-size:.95rem }
.presentation { padding:0; font-size:clamp(1rem, 1.22vw, 1.5rem) }
.presentation header { margin:0 0 14px }
.presentation .game-tile { min-height:clamp(80px,11vh,120px) }
.presentation .standings { margin-top:14px; max-width:none }
.presentation .standings ol { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr)); gap:5px 16px; margin:0 }
.presentation .standings h2 { font-size:1.22em; margin:8px 0 }
.presentation .standings li { align-items:center }
.presentation .mobile-board { display:none }
@media(max-width:700px) {
  .games-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px }
  .presentation .desktop-board { display:block }
  .birthday-board { padding:12px; min-width:0; }header { margin-bottom:16px; }h1 { font-size:26px; line-height:1.15; overflow-wrap:anywhere; }header p:not(.eyebrow) { font-size:14px; line-height:1.5; }
  .desktop-board { display:none; }.mobile-board { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
  .mobile-category { min-width:0; background:var(--surface-2); border:1px solid var(--line); border-radius:14px; padding:9px; }.mobile-category h2 { font-size:15px; margin:0 0 9px; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
  .mobile-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; }.mobile-tile { position:relative; min-height:48px; min-width:0; border:2px solid var(--line); border-radius:9px; background:var(--surface); color:var(--ink); font:inherit; font-size:17px; font-weight:800; padding:8px 4px; cursor:pointer; overflow-wrap:anywhere; }.mobile-tile.done { border-color:#168363; background:#16836320; }.mobile-tile.current { border-color:#7654d9; box-shadow:0 0 0 2px #7654d933; }.tile-mark { position:absolute; right:3px; top:1px; font-size:12px; }.standings { margin-top:20px; }.standings h2 { font-size:20px; }.standings li { padding:10px 0; }
}
</style>
