<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { tierMatchTiers, type TierMatchAssignments, type TierMatchTier } from '@doot-games/sdk'
import { moveTierObject } from './logic'

type Row = TierMatchTier | 'pool'
type Item = { id: string; name: string; image: string }
const props = defineProps<{ objects: Item[]; assignments: TierMatchAssignments; locked?: boolean; solution?: TierMatchAssignments }>()
const emit = defineEmits<{ 'update:assignments': [TierMatchAssignments] }>()
const root = ref<HTMLElement>()
const selected = ref<string>()
const hover = ref<Row>()
const ghost = ref<{ item: Item; x: number; y: number }>()
const rows = computed(() => [...tierMatchTiers, 'pool' as const].map(id => ({
  id, items: props.objects.filter(item => (Object.hasOwn(props.assignments, item.id) ? props.assignments[item.id] : 'pool') === id),
})))
let drag: { pointer: number; item: Item; x: number; y: number; source: HTMLElement } | undefined
let frame = 0
let ignoreClick = false

function place(row: Row, id = selected.value) {
  if (props.locked || !id || !props.objects.some(item => item.id === id)) return
  emit('update:assignments', moveTierObject(props.assignments, id, row))
  selected.value = undefined
}
function target(x: number, y: number) {
  const zone = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-tier-row]')
  return zone && root.value?.contains(zone) ? zone.dataset.tierRow as Row : undefined
}
function autoscroll() {
  if (!ghost.value || !root.value) return
  const { x, y } = ghost.value
  for (let el: HTMLElement | null = root.value; el; el = el.parentElement) {
    const viewport = el === document.scrollingElement
    if (!viewport && (!/(auto|scroll)/.test(getComputedStyle(el).overflowY) || el.scrollHeight <= el.clientHeight)) continue
    const rect = el.getBoundingClientRect()
    const top = viewport ? 0 : Math.max(0, rect.top)
    const bottom = viewport ? innerHeight : Math.min(innerHeight, rect.bottom)
    const delta = y < top + 44 ? -12 : y > bottom - 44 ? 12 : 0
    const previous = el.scrollTop
    el.scrollTop += delta
    if (el.scrollTop !== previous) break
  }
  hover.value = target(x, y)
  frame = requestAnimationFrame(autoscroll)
}
function pointerDown(event: PointerEvent, item: Item) {
  if (props.locked || drag || !event.isPrimary || event.button !== 0) return
  const source = event.currentTarget as HTMLElement
  source.setPointerCapture(event.pointerId)
  drag = { pointer: event.pointerId, item, x: event.clientX, y: event.clientY, source }
  ignoreClick = false
}
function pointerMove(event: PointerEvent) {
  if (drag?.pointer !== event.pointerId) return
  if (!ghost.value && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return
  if (!ghost.value) {
    selected.value = undefined
    frame = requestAnimationFrame(autoscroll)
  }
  ghost.value = { item: drag.item, x: event.clientX, y: event.clientY }
  hover.value = target(event.clientX, event.clientY)
}
function endDrag(event?: PointerEvent) {
  if (!drag || (event && drag.pointer !== event.pointerId)) return
  const { source, pointer, item } = drag
  const row = event?.type === 'pointerup' && ghost.value ? target(event.clientX, event.clientY) : undefined
  ignoreClick = !!ghost.value
  drag = undefined
  ghost.value = undefined
  hover.value = undefined
  cancelAnimationFrame(frame)
  if (source.hasPointerCapture(pointer)) source.releasePointerCapture(pointer)
  if (row) place(row, item.id)
}
function select(item: Item, event: MouseEvent) {
  if (ignoreClick && event.detail !== 0) {
    ignoreClick = false
    return
  }
  selected.value = selected.value === item.id ? undefined : item.id
}
function correct(item: Item, row: Row) {
  return row !== 'pool' && row === props.solution?.[item.id]
}
onBeforeUnmount(() => endDrag())
</script>

<template>
  <div ref="root" class="tier-match-board">
    <p v-if="!locked" class="help">Ziehe eine Karte oder tippe sie und dann das gewünschte Tier an.</p>
    <div v-for="row in rows" v-show="row.id !== 'pool' || !locked || row.items.length" :key="row.id"
      class="tier-row" :class="{ hovering: hover === row.id }" :data-tier-row="row.id" @click.self="place(row.id)">
      <button v-if="!locked" type="button" class="tier-label" :disabled="!selected"
        :aria-label="row.id === 'pool' ? 'In den Bilderpool' : `In Tier ${row.id}`" @click="place(row.id)">{{ row.id === 'pool' ? 'Pool' : row.id }}</button>
      <span v-else class="tier-label">{{ row.id === 'pool' ? 'Pool' : row.id }}</span>
      <div class="tier-items" @click.self="place(row.id)">
        <component :is="locked ? 'div' : 'button'" v-for="item in row.items" :key="item.id"
          :type="locked ? undefined : 'button'" class="tier-card" :class="{ selected: selected === item.id, correct: solution && correct(item, row.id), wrong: solution && !correct(item, row.id) }"
          :aria-pressed="locked ? undefined : selected === item.id"
          @pointerdown="pointerDown($event, item)" @pointermove="pointerMove" @pointerup="endDrag"
          @pointercancel="endDrag" @lostpointercapture="endDrag" @click="!locked && select(item, $event)">
          <img v-if="item.image" :src="item.image" alt="" draggable="false" />
          <span>{{ item.name }}</span><b v-if="solution">{{ correct(item, row.id) ? '✓' : '✗' }}</b>
        </component>
      </div>
    </div>
    <Teleport to="body">
      <div v-if="ghost" class="tier-card drag-ghost" :style="{ left: ghost.x + 'px', top: ghost.y + 'px' }" aria-hidden="true">
        <img v-if="ghost.item.image" :src="ghost.item.image" alt="" />
        <span>{{ ghost.item.name }}</span>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.tier-match-board { display:grid; gap:5px; background:#141925; color:#f1f3f8; padding:6px; border-radius:8px; min-width:0; text-align:left }
.help { margin:2px 4px 6px; font-size:.875rem; color:#d5dae5 }
.tier-row { --tier:#b9c9e6; display:grid; grid-template-columns:clamp(44px, 12%, 72px) minmax(0,1fr); min-height:57px; background:#242b3a; border:2px solid transparent; border-radius:5px }
.tier-row[data-tier-row="S"] { --tier:#ff7f7f }
.tier-row[data-tier-row="A"] { --tier:#ffbf7f }
.tier-row[data-tier-row="B"] { --tier:#ffdf7f }
.tier-row[data-tier-row="C"] { --tier:#ffff7f }
.tier-row[data-tier-row="D"] { --tier:#bfff7f }
.tier-row.hovering { border-color:var(--tier) }
.tier-label { display:grid; place-items:center; background:var(--tier); color:#191722; width:100%; min-height:44px; border:0; border-radius:3px; padding:0; font:inherit; font-weight:850 }
button.tier-label:enabled { cursor:pointer }
button.tier-label:disabled { opacity:1 }
.tier-items { display:flex; flex-wrap:wrap; gap:5px; align-content:center; padding:4px; min-width:0 }
.tier-card { position:relative; display:grid; align-content:start; width:clamp(64px, 16vw, 92px); max-width:100%; min-height:44px; box-sizing:border-box; border:2px solid #57617a; background:#30394a; color:#fff; border-radius:5px; padding:2px; font:inherit; font-size:.72rem; text-align:center; overflow-wrap:anywhere; user-select:none }
button.tier-card { touch-action:none; cursor:grab }
.tier-card img { width:100%; height:clamp(49px, 14vw, 72px); object-fit:contain; pointer-events:none }
.tier-card.selected { border-color:#fff; outline:2px solid #7ab8ff }
.tier-card.correct { border-color:#8ce5a4 }
.tier-card.wrong { border-color:#ff9b9b }
.tier-card b { position:absolute; top:2px; right:3px; background:#141925; padding:1px 5px; border-radius:3px }
.drag-ghost { position:fixed; z-index:9999; pointer-events:none; opacity:.85; transform:translate(-50%,-50%); }
</style>
