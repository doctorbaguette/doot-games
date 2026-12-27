<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { defaultStarRating } from '../utils/starRatingPreset'
import { cellStatus } from '../utils/boardEditorStatus'
import { BIRTHDAY_GRID_SIZE, boardCellSchema, boardDefinitionSchema, copyBirthdayBoard, defaultPhotoRoyale, createDefaultBoard, defaultBoardBrains, defaultBoardDraw, defaultBoardMapAttack, type BoardCell, type BoardDefinition, type BoardGameType, type LegacyBoardDefinition } from '@doot-games/sdk'
import { executionId } from '../utils/birthdayBoard'

const props = defineProps<{ initial?: BoardDefinition; playlistId?: string; isOwner?: boolean }>()
const board = ref<BoardDefinition>(boardDefinitionSchema.parse(JSON.parse(JSON.stringify(props.initial ?? createDefaultBoard()))))
let savedLocalBoard = JSON.stringify(board.value)
const copying = ref(false)
const saveId = computed(() => copying.value ? undefined : props.playlistId)
const legacy = computed(() => board.value.version === 1 ? board.value : undefined)
const grid = computed(() => board.value.version === 2 ? board.value : undefined)
const importIds = ref<string[]>([])
const legacySource = props.initial?.version === 1 ? props.initial : undefined
const authSession = authClient.useSession()
const signedIn = computed(() => props.isOwner || !!authSession.value?.data?.user)
const busy = ref(false), dirty = ref(!props.playlistId), error = ref(''), saved = ref(false)
const mediaImports = ref(0)
const mediaImporting = computed(() => mediaImports.value > 0)
function updateMediaImports(importing: boolean) { mediaImports.value += importing ? 1 : -1 }
const types: Array<{ id: BoardGameType; label: string }> = [
  { id: 'star-rating', label: 'STAR RATING – Geschmackssache' },
  { id: 'horse-race', label: 'Pferderennen ? physisches Kartenspiel mit Punktewetten' },
  { id: 'brains', label: 'BRAINS – einzelne Quizfrage' },
  { id: 'photo-royale', label: 'PHOTO ROYALE – Fototurnier' },
  { id: 'tier-match', label: 'TIER MATCH – geheime Tierlist nachbilden' },
  { id: 'map-attack', label: 'MAP ATTACK – Orte auf der Karte finden' },
  { id: 'draw', label: 'DRAW – Zeichnen und Abstimmen' },
  { id: 'versus', label: 'VERSUS – vollständiges Nidhogg-Turnier' },
]
function configure(cell: BoardCell) {
  if (cell.target.game === 'star-rating' && !cell.target['star-rating']) {
    cell.target['star-rating'] = defaultStarRating()
    if (/^Feld \d+$/.test(cell.label)) cell.label = cell.target['star-rating'].title
  }
  if (cell.target.game === 'horse-race') cell.target['horse-race'] ??= { partyEnabled: false }
  if (cell.target.game === 'brains') cell.target.brains ??= defaultBoardBrains()
  if (cell.target.game === 'photo-royale') cell.target['photo-royale'] ??= defaultPhotoRoyale()
  if (cell.target.game === 'tier-match') cell.target['tier-match'] ??= { title: 'TIER MATCH', description: '', prompt: 'Rekonstruiere das geheime Ranking.', timer: 180, objects: [] }
  if (cell.target.game === 'map-attack') cell.target['map-attack'] ??= defaultBoardMapAttack()
  if (cell.target.game === 'draw') cell.target.draw ??= defaultBoardDraw()
  if (cell.target.game === 'versus') cell.target.versus ??= { title: 'Nidhogg-Turnier', description: 'Ein Duell außerhalb von Doot.' }
}
watch(board, () => { dirty.value = true; saved.value = false }, { deep: true })
function move<T>(items: T[], index: number, step: number) {
  const target = index + step
  if (target < 0 || target >= items.length) return
  const item = items.splice(index, 1)[0]!
  items.splice(target, 0, item)
}
function addField(category: LegacyBoardDefinition['categories'][number]) {
  if (category.cells.length >= 10) return
  category.cells.push({ id: executionId(), label: `Feld ${category.cells.length + 1}`, value: (category.cells.length + 1) * 100, target: { kind: 'builtin', game: 'brains' } })
}
function addCategory() {
  if (!legacy.value || legacy.value.categories.length >= 12) return
  const category: LegacyBoardDefinition['categories'][number] = { id: executionId(), name: `Kategorie ${legacy.value.categories.length + 1}`, cells: [] }
  for (let i = 0; i < 5; i++) addField(category)
  legacy.value.categories.push(category)
}
const selectedId = ref<string | null>(null)
const dragging = ref<number | null>(null)
const cells = computed(() => grid.value
  ? grid.value.slots.flatMap((cell, fi) => cell ? [{ cell, fi, category: undefined }] : [])
  : (legacy.value?.categories ?? []).flatMap(category => category.cells.map((cell, fi) => ({ category, cell, fi }))))
const selected = computed(() => cells.value.find(item => item.cell.id === selectedId.value))
const prepared = computed(() => cells.value.filter(item => cellStatus(item.cell) === 'Fertig').length)
const maxRows = computed(() => Math.max(0, ...(legacy.value?.categories ?? []).map(category => category.cells.length)))
function selectSlot(index: number) {
  const slots = grid.value?.slots
  if (!slots) return
  const cell: BoardCell = slots[index] ?? { id: executionId(), label: '', value: 100, target: { kind: 'builtin', game: 'brains' } }
  if (!slots[index]) {
    configure(cell)
    slots[index] = cell
  }
  selectedId.value = cell.id
}
function swapSlots(from: number | null, to: number) {
  dragging.value = null
  const slots = grid.value?.slots
  if (!slots || from === null || from === to || to < 0 || to >= BIRTHDAY_GRID_SIZE) return
  const cell = slots[from]!
  slots[from] = slots[to]!
  slots[to] = cell
}
function clearSlot(index: number) {
  if (!grid.value || !window.confirm('Dieses Spiel aus dem bearbeiteten Board entfernen?')) return
  grid.value.slots[index] = null
  selectedId.value = null
}
function importBoard() {
  if (!legacySource || !importIds.value.length || (dirty.value && !window.confirm('Die Kopie verwendet den zuletzt gespeicherten Stand. Editor mit der Kopie öffnen?'))) return
  board.value = copyBirthdayBoard(legacySource, importIds.value)
  copying.value = true
  selectedId.value = null
}
function stepCell(step: number) { const i = cells.value.findIndex(item => item.cell.id === selectedId.value); const next = cells.value[i + step]; if (next) selectedId.value = next.cell.id }
function beforeUnload(event: BeforeUnloadEvent) { if (dirty.value) { event.preventDefault(); event.returnValue = '' } }
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
onBeforeRouteLeave(() => !dirty.value || window.confirm('Es gibt ungespeicherte Änderungen. Seite trotzdem verlassen?'))
async function save() {
  if (busy.value || mediaImporting.value || !signedIn.value) return
  error.value = ''; saved.value = false
  const parsed = boardDefinitionSchema.safeParse(board.value)
  if (!parsed.success) {
    const invalid = grid.value?.slots.findIndex(cell => cell && !boardCellSchema.safeParse(cell).success) ?? -1
    if (invalid >= 0) {
      selectSlot(invalid)
      const field = boardCellSchema.safeParse(grid.value!.slots[invalid])
      error.value = `Position ${invalid + 1} · ${field.error?.issues[0]?.message ?? 'Bitte die Spieleingaben prüfen.'}`
    } else error.value = 'Bitte den Namen und die Charaktere der Gameshow prüfen.'
    return
  }
  busy.value = true
  try {
    if (saveId.value === 'local-board') {
      const current = await $fetch<{ board: BoardDefinition }>('/api/playlists/local-board')
      if (JSON.stringify(current.board) !== savedLocalBoard) {
        error.value = 'Das Spielbrett wurde inzwischen geändert. Lade die Seite neu, bevor du weitere Änderungen speicherst.'
        return
      }
    }
    const response = await $fetch<{ id: string }>(saveId.value ? `/api/playlists/${saveId.value}` : '/api/playlists', {
      method: saveId.value ? 'PUT' : 'POST',
      body: { name: parsed.data.title, board: parsed.data, visibility: 'private' },
    })
    savedLocalBoard = JSON.stringify(parsed.data)
    dirty.value = false; saved.value = true
    if (!saveId.value) await navigateTo({ path: `/boards/${response.id}`, query: { saved: '1' } })
  } catch (e) {
    error.value = (e as { statusCode?: number }).statusCode === 401 ? 'Bitte anmelden, um dieses Board zu speichern.' : 'Das Board konnte nicht gespeichert werden. Bitte Anmeldung und Verbindung prüfen.'
  } finally { busy.value = false }
}
</script>

<template>
  <main class="board-editor wrap">
    <header><h1>Gameshow-Board bearbeiten</h1><p>Wähle ein Feld, um seinen Spielinhalt zu bearbeiten.</p><NuxtLink :to="playlistId === 'local-board' ? '/' : '/playlists'" class="btn btn-ghost">{{ playlistId === 'local-board' ? 'Zur Startseite' : 'Meine Gameshows' }}</NuxtLink></header>
    <p v-if="!signedIn" class="notice">Bitte zuerst <NuxtLink :to="`/login?redirect=${encodeURIComponent($route.path)}`">anmelden oder registrieren</NuxtLink>, um zu speichern.</p>
    <details v-if="legacy && legacySource" class="notice legacy-import">
      <summary>Spiele in neues 4×4-Board übernehmen</summary>
      <p>Wähle bis zu 16 Spiele aus der gespeicherten Vorlage. Die Reihenfolge der Auswahl bestimmt die Startpositionen. Die Kopie enthält auch die Spielercharaktere. Das bisherige Board bleibt erhalten.</p>
      <div class="import-list">
        <section v-for="category in legacySource.categories" :key="category.id">
          <h3>{{ category.name }}</h3>
          <label v-for="cell in category.cells" :key="cell.id" class="inline-option">
            <input v-model="importIds" type="checkbox" :value="cell.id" :disabled="importIds.length >= BIRTHDAY_GRID_SIZE && !importIds.includes(cell.id)" />
            {{ cell.label }} · {{ cell.target.game.toUpperCase() }} · {{ cell.value }} Punkte
          </label>
        </section>
      </div>
      <button type="button" class="btn btn-primary" :disabled="!importIds.length || busy || mediaImporting" @click="importBoard">4×4-Kopie vorbereiten ({{ importIds.length }}/16)</button>
    </details>
    <form @submit.prevent="save"><fieldset :disabled="busy">
      <label class="board-title">Gameshow-Name<input v-model="board.title" maxlength="120" required /></label>
      <BirthdayCharacterEditor v-model="board.characters" :signed-in="signedIn" @importing="updateMediaImports" />
      <div class="overview"><strong>{{ grid ? cells.length : prepared }} von {{ grid ? BIRTHDAY_GRID_SIZE : cells.length }} Feldern {{ grid ? 'belegt' : 'vorbereitet' }}</strong><span v-if="grid">Zum Umsortieren ein Spiel ziehen oder seine Position ändern.</span><span v-else>Leer · Entwurf · Fertig</span></div>
      <div class="workspace" :class="{ 'has-selection': selected }"><section class="board-area" aria-label="Board-Übersicht">
        <div v-if="grid" class="board-grid grid-editor">
          <button v-for="(cell, index) in grid.slots" :key="index" type="button" class="tile"
            :class="[cell ? ((cell.target.game === 'star-rating' ? cellStatus(cell) === 'Fertig' : boardCellSchema.safeParse(cell).success) ? 'fertig' : 'entwurf') : 'empty', { active: cell && selectedId === cell.id }]"
            :data-field-id="cell?.id" :aria-label="`Position ${index + 1}: ${cell?.label || (cell ? 'Unbenanntes Spiel' : 'Leer')}`"
            :aria-pressed="!!cell && selectedId === cell.id" :draggable="!!cell" @click="selectSlot(index)"
            @dragstart="dragging = index; $event.dataTransfer?.setData('text/plain', String(index))"
            @dragend="dragging = null" @dragover.prevent @drop.prevent="swapSlots(dragging, index)">
            <strong>{{ cell?.label || (cell ? 'Unbenanntes Spiel' : '+ Leeres Feld') }}</strong>
            <small v-if="cell">{{ cell.target.game.toUpperCase() }}<template v-if="!boardCellSchema.safeParse(cell).success || cell.target.game === 'star-rating' && cellStatus(cell) !== 'Fertig'"> · Entwurf</template></small>
          </button>
        </div>
        <template v-else-if="legacy"><div class="board-grid" :style="{ '--columns': legacy.categories.length }">
          <div v-for="(category, ci) in legacy.categories" :key="category.id" class="category-editor" :data-category-id="category.id">
            <input v-model="category.name" :aria-label="`Kategoriename ${ci + 1}`" maxlength="80" required />
            <template v-for="row in maxRows" :key="row"><button v-if="category.cells[row - 1]" type="button" class="tile" :class="[cellStatus(category.cells[row - 1]!).toLowerCase(), { active: selectedId === category.cells[row - 1]!.id }]" :data-field-id="category.cells[row - 1]!.id" :aria-pressed="selectedId === category.cells[row - 1]!.id" :title="`${category.cells[row - 1]!.label} · ${category.cells[row - 1]!.target.game.toUpperCase()} · ${category.cells[row - 1]!.value} Punkte · ${cellStatus(category.cells[row - 1]!)}`" @click="selectedId = category.cells[row - 1]!.id"><strong>{{ category.cells[row - 1]!.value }}</strong><span>{{ category.cells[row - 1]!.label }}</span><small>{{ cellStatus(category.cells[row - 1]!) }}</small></button><div v-else class="placeholder" /></template>
            <button type="button" class="small-button" :disabled="category.cells.length >= 10" @click="addField(category)">+ Feld</button><div class="reorder"><button type="button" :disabled="ci === 0" :aria-label="`${category.name} nach links`" @click="move(legacy.categories, ci, -1)">←</button><button type="button" :disabled="ci === legacy.categories.length - 1" :aria-label="`${category.name} nach rechts`" @click="move(legacy.categories, ci, 1)">→</button></div>
          </div></div><button type="button" class="btn btn-ghost" :disabled="legacy.categories.length >= 12" @click="addCategory">Kategorie hinzufügen</button></template>
      </section>
      <aside v-if="selected" class="detail-panel" aria-label="Feld bearbeiten"><template v-for="{ cell, category, fi } in [selected]" :key="cell.id"><div class="panel-header"><div><small>{{ category ? `${category.name} · Feld ${fi + 1}` : `Position ${fi + 1}` }}</small><h2>Feld bearbeiten</h2></div><button type="button" class="btn btn-ghost" @click="selectedId = null">Zurück zum Board</button></div><p v-if="category">{{ cellStatus(cell) }} <span v-if="cellStatus(cell) === 'Entwurf'">· Bitte Pflichtangaben vervollständigen.</span></p><div class="field-editor" :data-field-id="cell.id">
            <label>{{ grid ? 'Spielname' : 'Feldbeschriftung' }}<input v-model="cell.label" maxlength="120" required /></label>
            <label>{{ grid ? 'Punktelimit für dieses Spiel' : 'Wert' }}<input v-model.number="cell.value" type="number" min="0" max="1000000" step="1" required /></label>
            <label>Spieltyp<select v-model="cell.target.game" @change="(grid || cell.target.game === 'map-attack' || cell.target.game === 'star-rating') && configure(cell)"><option v-for="type in types" :key="type.id" :value="type.id">{{ type.label }}</option></select></label>
            <div class="content-editor"><p v-if="!cell.target[cell.target.game]">Noch kein eigener Spielinhalt angelegt. <button type="button" class="btn btn-ghost" @click="configure(cell)">Spielinhalt anlegen</button></p>
              <label>Öffentliche Feldbeschreibung (keine Lösung)<textarea v-model="cell.description" maxlength="2000" rows="2" /></label>
              <BoardMediaPicker v-if="grid" v-model="cell.previewImageId" trigger-label="Vorschaubild auswählen / hochladen" />
              <template v-if="cell.target.game === 'brains' && cell.target.brains">
                <label>Fragetext<textarea v-model="cell.target.brains.prompt" maxlength="2000" rows="3" required /></label>
                <label v-for="(option, oi) in cell.target.brains.options" :key="oi">Antwort {{ String.fromCharCode(65 + oi) }}<input v-model="option.label" maxlength="500" required /></label>
                <label>Richtige Antwort<select v-model.number="cell.target.brains.correct" aria-label="Richtige Antwort"><option v-for="(_, oi) in cell.target.brains.options" :key="oi" :value="oi">{{ String.fromCharCode(65 + oi) }}</option></select></label>
                <label class="inline-option"><input type="checkbox" :checked="cell.target.brains.timer != null" @change="cell.target.brains.timer = ($event.target as HTMLInputElement).checked ? 30 : null" />Countdown für die Quizfrage</label>
                <label v-if="cell.target.brains.timer != null">Zeitlimit in Sekunden<input v-model.number="cell.target.brains.timer" type="number" min="5" max="600" required /></label>
                <label>Erklärung (erst nach Auflösung sichtbar)<textarea v-model="cell.target.brains.explanation" maxlength="4000" rows="3" /></label>
                <BoardMediaPicker v-model="cell.target.brains.imageId" />
              </template>
              <template v-if="cell.target.game === 'draw' && cell.target.draw">
                <label>Zeichenprompt<textarea v-model="cell.target.draw.prompt" maxlength="2000" rows="3" required /></label>
                <label class="inline-option"><input type="checkbox" :checked="cell.target.draw.timer === null" @change="cell.target.draw.timer = ($event.target as HTMLInputElement).checked ? null : 90" />Ohne Zeitlimit</label>
                <label v-if="cell.target.draw.timer !== null">Zeitlimit in Sekunden<input v-model.number="cell.target.draw.timer" type="number" min="5" max="600" required /></label>
                <label>Countdown für die Abstimmung in Sekunden<input :value="cell.target.draw.voteTimer ?? 30" type="number" min="5" max="600" required @input="cell.target.draw.voteTimer = Number(($event.target as HTMLInputElement).value)" /></label>
                <p>Optionales Referenzbild für die Zeichenaufgabe:</p><BoardMediaPicker v-model="cell.target.draw.imageId" />
              </template>
              <StarRatingEditor v-if="cell.target.game === 'star-rating' && cell.target['star-rating']"
                v-model="cell.target['star-rating']" @imported="title => { if (cell.label === 'STAR RATING') cell.label = title }" />
              <div v-if="cell.target.game === 'horse-race'">
                <p>Die Spieler setzen vorhandene Gameshow-Punkte. Der Feldwert wird nicht zus?tzlich vergeben.</p>
                <label v-if="cell.target['horse-race']"><input v-model="cell.target['horse-race'].partyEnabled" type="checkbox" /> Freiwillige Partywette erlauben</label>
              </div>
              <template v-if="cell.target.game === 'photo-royale' && cell.target['photo-royale']">
                <label>Spieltitel<input v-model="cell.target['photo-royale'].title" maxlength="120" required /></label>
                <label>Aufgabenstellung<textarea v-model="cell.target['photo-royale'].prompt" maxlength="2000" rows="3" required /></label>
                <label>Zeit für Fotosuche und Upload (Sekunden)<input v-model.number="cell.target['photo-royale'].uploadSeconds" type="number" min="5" max="600" required /></label>
                <label>Abstimmungszeit pro Duell (Sekunden)<input v-model.number="cell.target['photo-royale'].voteSeconds" type="number" min="5" max="180" required /></label>
                <label>Gewicht der Host-Stimme<input v-model.number="cell.target['photo-royale'].hostWeight" type="number" min="1" max="20" required /></label>
              </template>
              <TierMatchEditor v-if="cell.target.game === 'tier-match' && cell.target['tier-match']" v-model="cell.target['tier-match']" :import-state="updateMediaImports" />
              <MapAttackEditor v-if="cell.target.game === 'map-attack' && cell.target['map-attack']" v-model="cell.target['map-attack']" />
              <template v-if="cell.target.game === 'versus' && cell.target.versus">
                <label>Turniertitel<input v-model="cell.target.versus.title" maxlength="120" required /></label>
                <label>Turnierbeschreibung<textarea v-model="cell.target.versus.description" maxlength="2000" rows="3" /></label>
                <p>Vollständiges Turnier mit Auslosung, Freilosen und Zuschauerwetten. Wertung: 1000 Punkte je Sieg, 300 je richtigem Tipp.</p>
              </template>
            </div>
            <div v-if="category" class="field-actions"><button type="button" class="btn btn-ghost" :disabled="fi === 0" @click="move(category.cells, fi, -1)">Feld nach oben</button>
              <button type="button" class="btn btn-ghost" :disabled="fi === category.cells.length - 1" @click="move(category.cells, fi, 1)">Feld nach unten</button></div>
            <div v-else-if="grid" class="field-actions">
              <label>Position auf dem Board<select :value="fi" @change="swapSlots(fi, Number(($event.target as HTMLSelectElement).value))">
                <option v-for="(other, index) in grid.slots" :key="index" :value="index">{{ index + 1 }} · {{ other?.label || (other ? 'Unbenannt' : 'Leer') }}</option>
              </select></label>
              <button type="button" class="btn btn-ghost" @click="clearSlot(fi)">Feld leeren</button>
            </div>
      </div><div class="panel-actions"><button type="button" class="btn btn-ghost" :disabled="cells[0]?.cell.id === selectedId" @click="stepCell(-1)">Vorheriges Feld</button><button type="button" class="btn btn-ghost" :disabled="cells[cells.length - 1]?.cell.id === selectedId" @click="stepCell(1)">Nächstes Feld</button></div><p>Änderungen bleiben beim Feldwechsel erhalten. Speichere anschließend das Board.</p><button type="submit" class="btn btn-primary" :disabled="mediaImporting || !signedIn">Board speichern</button></template></aside></div>
    </fieldset><div class="save-bar"><button type="submit" class="btn btn-primary" :disabled="busy || mediaImporting || !signedIn">{{ busy ? 'Wird gespeichert …' : 'Board speichern' }}</button><NuxtLink v-if="saveId && !dirty && !busy" :to="`/host/playlist/${saveId}`" class="btn btn-primary" :target="saveId === 'local-board' ? undefined : '_blank'">Gameshow öffnen</NuxtLink><span v-if="dirty">Ungespeicherte Änderungen</span><span v-if="saved || ($route.query.saved === '1' && !dirty)" role="status">Board gespeichert.</span></div><p v-if="error" role="alert">{{ error }}</p></form>
  </main>
</template>
<style scoped>
.board-editor{padding:20px 0 80px}header{margin-bottom:14px}header h1{margin:0}header p{margin:8px 0}.notice{padding:12px;border:1px solid var(--line);border-radius:8px}fieldset{border:0;padding:0;margin:0;min-width:0}label{display:flex;flex-direction:column;gap:5px;min-width:0}input,select,textarea{font:inherit;padding:9px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--ink);width:100%;box-sizing:border-box}.board-title{max-width:420px}.overview,.panel-header,.panel-actions,.field-actions,.save-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.overview{margin:16px 0 8px}.overview span{font-size:.85rem;opacity:.8}.workspace{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}.workspace.has-selection{grid-template-columns:minmax(0,1fr) minmax(320px,380px)}.board-area{min-width:0}.board-grid{display:grid;grid-template-columns:repeat(var(--columns),minmax(0,1fr));gap:5px;margin-bottom:10px}.category-editor{display:flex;flex-direction:column;gap:5px;min-width:0}.category-editor>input{text-align:center;font-weight:700;padding:8px 3px;font-size:clamp(.65rem,1vw,.95rem);height:48px}.tile,.placeholder{height:clamp(55px,8vh,85px);min-width:0}.tile{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:2px;border:1px solid #39465c;border-radius:5px;background:#18243a;color:#f2d889;cursor:pointer}.tile strong{font-size:clamp(1rem,2vw,1.6rem)}.tile span{font-size:.7rem;color:#d6ddeb;max-width:95%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tile small{font-size:.65rem;color:#aab8cc}.tile.fertig{border-color:#668b78}.tile.entwurf{border-color:#a18755}.tile.active{outline:3px solid #e7ba5c;outline-offset:-3px}.tile:focus-visible,button:focus-visible{outline:3px solid #e7ba5c;outline-offset:2px}.small-button,.reorder button{background:transparent;color:var(--ink);border:1px solid var(--line);border-radius:4px;cursor:pointer}.reorder{display:flex;justify-content:center;gap:4px}.detail-panel{background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:16px;display:flex;flex-direction:column;gap:12px;min-width:0;align-self:start}.detail-panel h2,.detail-panel p{margin:0}.field-editor,.content-editor{display:grid;gap:12px}.inline-option{flex-direction:row;align-items:center}.inline-option input{width:22px;height:22px}.btn{min-height:44px}.save-bar{position:sticky;bottom:0;justify-content:flex-start;padding:12px;margin-top:14px;background:var(--surface);border:1px solid var(--line);border-radius:10px;z-index:2}
@media(max-width:800px){.workspace.has-selection{grid-template-columns:minmax(0,1fr)}.detail-panel{position:fixed;inset:0;z-index:20;border-radius:0;overflow-y:auto;padding:16px 16px 32px;background:var(--surface)}.tile span{display:none}.tile{height:60px}.tile small{font-size:.55rem}.category-editor>input{font-size:.65rem}.board-grid{gap:3px}.small-button{font-size:.65rem;padding:4px 0}.overview{font-size:.85rem}}
.grid-editor { --columns:4; gap:8px }
.grid-editor .tile { height:auto; min-height:82px; padding:8px; overflow-wrap:anywhere; color:var(--ink); background:var(--surface-2) }
.grid-editor .tile strong { font-size:clamp(.8rem, 1.25vw, 1.1rem); line-height:1.2 }
.grid-editor .empty { border-style:dashed; color:var(--ink-soft) }
.legacy-import summary { cursor:pointer; font-weight:700 }
.import-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)); gap:12px; max-height:50vh; overflow:auto; margin:12px 0 }
.import-list h3 { margin:0 0 6px }
.import-list label { margin-bottom:5px }
@media(max-width:800px) { .detail-panel { z-index:510 } }
@media(max-width:500px) {
  .grid-editor { --columns:2 }
  .reorder { gap:2px }
  .reorder button { min-width:0; padding-inline:2px }
}
</style>
