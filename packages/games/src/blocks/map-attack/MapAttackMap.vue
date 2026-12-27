<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { GeoJSONSource, Map as LibreMap, Marker, StyleSpecification } from 'maplibre-gl'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import {
  MAP_ATTACK_MAX_LAT, uniqueMapAttackCoordinates, withinMapAttackBounds,
  type MapAttackBounds, type MapAttackCoordinate, type MapAttackLocation, type MapAttackSettings,
} from '@doot-games/sdk'
import { mapAttackRadiusPath, nearestMapLongitude, wrapMapLongitude } from './logic'
import 'maplibre-gl/dist/maplibre-gl.css'

export interface PinBadge { id: string; name: string; points: number }
export interface DisplayPin extends MapAttackCoordinate {
  label: string; color: string; number?: number | string; target?: boolean; badge?: PinBadge
}
export interface MapLine { from: MapAttackCoordinate; to: MapAttackCoordinate; color: string; label: string }

const props = withDefaults(defineProps<{
  start: MapAttackSettings['start']; bounds?: MapAttackBounds; style?: MapAttackSettings['style']
  editable?: boolean; limit?: number; fit?: boolean; pins?: DisplayPin[]; lines?: MapLine[]
  radius?: number; circleCenters?: MapAttackCoordinate[]; label?: string
}>(), { style: 'normal', label: 'Karte', limit: 0 })
const locations = defineModel<MapAttackLocation[]>({ default: () => [] })
const surface = ref<HTMLDivElement>()
const loading = ref(true)
const failed = ref(false)
const warning = ref('')
const badges = shallowRef<Array<{ badge: PinBadge; pin: DisplayPin; element: HTMLDivElement }>>([])
const selected = ref<number>()
const history = ref<MapAttackLocation[][]>([])
let map: LibreMap | undefined
let libre: typeof import('maplibre-gl') | undefined
let markers: Marker[] = []
let observer: ResizeObserver | undefined
let timeout: ReturnType<typeof setTimeout> | undefined
let disposed = false
let suppressClickUntil = 0
let touchOrigin: Touch | undefined
let dragging = false

const coordinate = (lng: number, lat: number) => ({
  lng: wrapMapLongitude(lng), lat: Math.max(-MAP_ATTACK_MAX_LAT, Math.min(MAP_ATTACK_MAX_LAT, lat)),
})
const lngLat = (point: MapAttackCoordinate): [number, number] => [point.lng, point.lat]
function reset() {
  map?.jumpTo({ center: lngLat(props.start), zoom: props.start.zoom })
}
function view() {
  if (!map || loading.value) return
  const center = map.getCenter()
  return { ...coordinate(center.lng, center.lat), zoom: map.getZoom() }
}
function viewportBounds() {
  if (!map || loading.value) return
  const bounds = map.getBounds()
  return {
    west: Math.max(-180, bounds.getWest()), east: Math.min(180, bounds.getEast()),
    south: Math.max(-MAP_ATTACK_MAX_LAT, bounds.getSouth()), north: Math.min(MAP_ATTACK_MAX_LAT, bounds.getNorth()),
  }
}
defineExpose({ view, viewportBounds })

function edit(next: MapAttackLocation[], nextSelected?: number) {
  if (!props.editable) return false
  if (!next.every(pin => withinMapAttackBounds(pin, props.bounds))) {
    warning.value = 'Der Pin muss im erlaubten Kartenbereich liegen.'
    return false
  }
  if (!uniqueMapAttackCoordinates(next)) {
    warning.value = 'An dieser Stelle steht bereits ein Pin.'
    return false
  }
  history.value = [...history.value.slice(-39), locations.value]
  warning.value = ''
  selected.value = nextSelected
  locations.value = next
  return true
}
function add(point: MapAttackCoordinate) {
  if (!props.editable) return
  if (locations.value.length >= props.limit) {
    warning.value = 'Alle Pins sind gesetzt. Verschiebe oder lösche einen Pin.'
    return
  }
  edit([...locations.value, point], locations.value.length)
}
function remove() {
  const index = selected.value ?? locations.value.length - 1
  if (index >= 0) edit(locations.value.filter((_, i) => i !== index))
}
function undo() {
  const prior = history.value.at(-1)
  if (!prior || !props.editable) return
  if (prior.length > props.limit || !prior.every(pin => withinMapAttackBounds(pin, props.bounds))) {
    history.value = []
    return
  }
  locations.value = prior
  history.value = history.value.slice(0, -1)
  selected.value = undefined
  warning.value = ''
}
function touchStart(event: TouchEvent) {
  touchOrigin = event.touches.length === 1 ? event.touches[0] : undefined
  if (!touchOrigin) suppressClickUntil = performance.now() + 450
}
function touchMove(event: TouchEvent) {
  const touch = event.touches[0]
  if (!touch || !touchOrigin || event.touches.length > 1
    || Math.hypot(touch.clientX - touchOrigin.clientX, touch.clientY - touchOrigin.clientY) > 8) {
    touchOrigin = undefined
    suppressClickUntil = performance.now() + 450
  }
}
function cancelTouch() {
  touchOrigin = undefined
  suppressClickUntil = performance.now() + 450
  dragging = false
}

function fitPins() {
  if (!map || !libre || !props.fit || !props.pins?.length) return
  const anchor = props.pins[0]!.lng
  const bounds = new libre.LngLatBounds()
  for (const pin of props.pins) bounds.extend([nearestMapLongitude(pin.lng, anchor), pin.lat])
  if (props.radius && props.radius < 4_000_000) {
    for (const center of props.circleCenters ?? []) {
      for (const point of mapAttackRadiusPath(center, props.radius)) bounds.extend([nearestMapLongitude(point.lng, anchor), point.lat])
    }
  }
  map.fitBounds(bounds, { padding: 45, maxZoom: Math.max(12, Math.min(18, props.start.zoom + 2)), duration: 0 })
}

function layoutBadges() {
  if (!map || !surface.value || !badges.value.length) return
  const { clientWidth: width, clientHeight: height } = surface.value
  const center = map.getCenter().lng
  const project = (pin: MapAttackCoordinate) => map!.project([nearestMapLongitude(pin.lng, center), pin.lat])
  const badgeWidth = 156, badgeHeight = 80, inset = 23
  const occupied = (props.pins ?? []).map(pin => {
    const { x, y } = project(pin)
    return { x: x - 17, y: y - 17, width: 34, height: 34 }
  })
  for (const { pin, element } of badges.value) {
    const { x, y } = project(pin)
    const placements = [
      [x - badgeWidth / 2, y - inset - badgeHeight], [x + inset, y - badgeHeight / 2],
      [x - inset - badgeWidth, y - badgeHeight / 2], [x - badgeWidth / 2, y + inset],
    ] as const
    const chosen = placements.find(([left, top]) => left > 4 && top > 4 && left + badgeWidth < width - 4
      && top + badgeHeight < height - 23 && occupied.every(rect => left > rect.x + rect.width
        || left + badgeWidth < rect.x || top > rect.y + rect.height || top + badgeHeight < rect.y))
    element.hidden = !chosen
    if (chosen) {
      occupied.push({ x: chosen[0], y: chosen[1], width: badgeWidth, height: badgeHeight })
      element.style.left = `${chosen[0] - x + 19}px`
      element.style.top = `${chosen[1] - y + 19}px`
    }
  }
}

function drawMarkers() {
  if (!map || !libre) return
  markers.forEach(marker => marker.remove())
  markers = []
  dragging = false
  const targets: typeof badges.value = []
  for (const [i, pin] of (props.pins ?? locations.value).entries()) {
    const display = props.pins?.[i]
    const label = display?.label ?? locations.value[i]?.name ?? `Pin ${i + 1}`
    const element = document.createElement(props.editable ? 'button' : 'div')
    if (element instanceof HTMLButtonElement) element.type = 'button'
    element.className = 'map-attack-marker'
    if (display?.target) element.classList.add('map-attack-target')
    element.textContent = String(display?.number ?? i + 1)
    element.style.setProperty('--pin', display?.color ?? '#ffcd63')
    element.title = label
    element.setAttribute('aria-label', label)
    if (props.editable) element.setAttribute('aria-pressed', String(selected.value === i))
    if (display?.badge) {
      const badge = document.createElement('div')
      badge.className = 'map-attack-pin-label'
      element.append(badge)
      targets.push({ pin: display, badge: display.badge, element: badge })
    }
    const marker = new libre.Marker({ element, draggable: props.editable, clickTolerance: 6 }).setLngLat(lngLat(pin)).addTo(map)
    if (props.editable) {
      element.addEventListener('click', event => {
        event.stopPropagation()
        selected.value = i
        markers.forEach((item, index) => item.getElement().setAttribute('aria-pressed', String(index === i)))
      })
      marker.on('dragstart', () => { dragging = true })
      marker.on('dragend', () => {
        dragging = false
        suppressClickUntil = performance.now() + 350
        const { lng, lat } = marker.getLngLat()
        const next = locations.value.map((location, index) => index === i ? { ...location, ...coordinate(lng, lat) } : location)
        if (!edit(next, i)) marker.setLngLat(lngLat(pin))
      })
    }
    markers.push(marker)
  }
  badges.value = targets
  layoutBadges()
}

function overlays(): FeatureCollection {
  const features: Feature<Geometry>[] = []
  if (props.bounds) {
    const { west, east, south, north } = props.bounds
    features.push({ type: 'Feature', properties: { color: '#286780' }, geometry: {
      type: 'LineString', coordinates: [[west, south], [east, south], [east, north], [west, north], [west, south]],
    } })
  }
  if (props.radius) for (const center of props.circleCenters ?? []) {
    const path = mapAttackRadiusPath(center, props.radius).map(lngLat)
    // A ring around a pole may wrap across the entire Mercator map.
    // Keep its outline and only fill rings that close in the same world copy.
    if (Math.abs(path[0]![0] - path.at(-1)![0]) < 1e-6) {
      path[path.length - 1] = path[0]!
      features.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [path] } })
    }
    features.push({ type: 'Feature', properties: { color: '#09695c' }, geometry: { type: 'LineString', coordinates: path } })
  }
  for (const { from, to, color, label } of props.lines ?? []) {
    const end = nearestMapLongitude(to.lng, from.lng)
    features.push({ type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: [lngLat(from), [end, to.lat]] } })
    features.push({ type: 'Feature', properties: { label }, geometry: { type: 'Point', coordinates: [(from.lng + end) / 2, (from.lat + to.lat) / 2] } })
  }
  return { type: 'FeatureCollection', features }
}

function drawOverlays() {
  if (!map) return
  const data = overlays()
  const source = map.getSource<GeoJSONSource>('map-attack-overlay')
  if (source) { source.setData(data); return }
  if (!map.isStyleLoaded() || !data.features.length) return
  map.addSource('map-attack-overlay', { type: 'geojson', data })
  map.addLayer({ id: 'map-attack-radius', type: 'fill', source: 'map-attack-overlay',
    filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#16a58c', 'fill-opacity': 0.18 } })
  map.addLayer({ id: 'map-attack-connection', type: 'line', source: 'map-attack-overlay',
    filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': ['get', 'color'], 'line-width': 3 } })
  map.addLayer({ id: 'map-attack-distance', type: 'symbol', source: 'map-attack-overlay',
    filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'],
      'text-size': 15, 'text-offset': [0, -2], 'text-allow-overlap': true },
    paint: { 'text-color': '#142026', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } })
}

const labelSources = new Set(['transportation', 'transportation_name', 'waterway', 'water_name', 'place'])
function filteredStyle(_previous: StyleSpecification | undefined, style: StyleSpecification): StyleSpecification {
  return { ...style, layers: style.layers.filter(layer => layer.type !== 'symbol'
    || (props.style === 'normal' && 'source-layer' in layer && labelSources.has(layer['source-layer'] ?? ''))) }
}
function setStyle() {
  if (!map) return
  loading.value = true
  failed.value = false
  clearTimeout(timeout)
  timeout = setTimeout(() => { loading.value = false; failed.value = true }, 15000)
  map.setStyle('https://tiles.openfreemap.org/styles/bright', { diff: false, transformStyle: filteredStyle })
}
function disposeMap() {
  clearTimeout(timeout)
  observer?.disconnect()
  markers.forEach(marker => marker.remove())
  markers = []
  badges.value = []
  map?.remove()
  map = undefined
}
async function initialize() {
  disposeMap()
  loading.value = true
  failed.value = false
  try {
    if (!libre) {
      const [library, worker] = await Promise.all([
        import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
      ])
      library.setWorkerUrl(worker.default)
      libre = library
    }
    if (disposed || !surface.value) return
    map = new libre.Map({
      container: surface.value, center: lngLat(props.start), zoom: props.start.zoom, maxZoom: 22,
      dragRotate: false, touchPitch: false, doubleClickZoom: false, clickTolerance: 7,
    })
    map.touchZoomRotate.disableRotation()
    map.addControl(new libre.NavigationControl({ showCompass: false }), 'top-right')
    map.on('error', () => { failed.value = true })
    map.on('move', layoutBadges)
    map.on('style.load', () => {
      drawOverlays()
      fitPins()
    })
    map.on('idle', () => {
      if (!map?.isStyleLoaded()) return
      clearTimeout(timeout)
      loading.value = false
      if (!map.getSource('map-attack-overlay')) drawOverlays()
    })
    map.on('click', event => {
      if (loading.value || failed.value || dragging || performance.now() < suppressClickUntil
        || (event.originalEvent.target as HTMLElement)?.closest('.map-attack-marker')) return
      add(coordinate(event.lngLat.lng, event.lngLat.lat))
    })
    map.getCanvas().setAttribute('aria-label', props.label)
    map.getCanvas().addEventListener('keydown', event => {
      if (event.key !== 'Enter' || !map || !props.editable || loading.value || failed.value) return
      event.preventDefault()
      const { lng, lat } = map.getCenter()
      add(coordinate(lng, lat))
    })
    observer = new ResizeObserver(() => { map?.resize(); layoutBadges() })
    observer.observe(surface.value)
    drawMarkers()
    setStyle()
  } catch {
    disposeMap()
    failed.value = true
    loading.value = false
  }
}
onMounted(initialize)
onBeforeUnmount(() => { disposed = true; disposeMap() })
watch(() => props.style, setStyle)
watch(() => props.start, reset, { deep: true })
watch([() => props.pins, locations, () => props.editable], drawMarkers, { deep: true })
watch([() => props.radius, () => props.circleCenters, () => props.lines, () => props.bounds], drawOverlays, { deep: true })
watch([() => props.fit, () => props.pins], fitPins, { deep: true })
</script>

<template>
  <div class="map-attack-map">
    <div class="map-frame">
      <div ref="surface" class="map-canvas" @touchstart.capture.passive="touchStart" @touchmove.capture.passive="touchMove" @touchcancel="cancelTouch" />
      <Teleport v-for="entry in badges" :key="entry.badge.id" :to="entry.element">
        <slot name="badge" :badge="entry.badge" />
      </Teleport>
      <div v-if="failed" class="map-status" role="alert">
        <span>Karte konnte nicht vollständig geladen werden. Prüfe Internetverbindung und WebGL.</span>
        <button type="button" @click="initialize">Erneut laden</button>
      </div>
      <div v-else-if="loading" class="map-status" role="status">Karte wird geladen …</div>
    </div>
    <div class="map-controls">
      <button type="button" :disabled="loading" @click="reset">Startausschnitt</button>
      <template v-if="editable">
        <button type="button" :disabled="!locations.length" @click="remove">Pin löschen</button>
        <button type="button" :disabled="!history.length" @click="undo">Rückgängig</button>
      </template>
    </div>
    <p v-if="editable && warning" class="map-warning" role="status">{{ warning }}</p>
  </div>
</template>

<style scoped>
.map-attack-map { display:flex; flex-direction:column; gap:6px; min-width:0 }
.map-frame { isolation:isolate; position:relative; height:var(--map-attack-height, 52vh); min-height:200px; border:1px solid #495869; border-radius:12px; overflow:hidden; background:#1b2b37 }
.map-canvas { position:absolute; inset:0 }
.map-status { position:absolute; inset:auto 8px 32px; display:flex; align-items:center; flex-wrap:wrap; gap:8px; padding:10px; border-radius:8px; background:#14212c; color:#fff; font-size:.9rem }
.map-controls { display:flex; flex-wrap:wrap; gap:5px }
.map-controls button,.map-status button { color:#e7edf5; background:#1a2936; border:1px solid #526275; border-radius:6px; font:inherit; font-size:.82rem; padding:5px 8px; min-height:40px; cursor:pointer }
.map-controls button:disabled { opacity:.5; cursor:default }
@media(max-width:375px) { .map-controls button { font-size:.75rem; padding-inline:5px } }
.map-warning { margin:0; color:#ffda8b; font-size:.85rem }
.map-canvas :deep(.maplibregl-ctrl button) { width:40px; height:40px }
.map-canvas :deep(.map-attack-marker) { display:grid; place-items:center; padding:0; width:38px; height:38px; border:2px solid #111b22; border-radius:50%; box-shadow:0 0 0 2px #fff,0 3px 6px #0008; background:var(--pin); color:#10202a; font:800 16px/1 system-ui; z-index:1 }
.map-canvas :deep(.map-attack-target) { width:52px; height:52px }
.map-canvas :deep(.map-attack-pin-label) { position:absolute; width:156px; min-height:66px; pointer-events:none; z-index:3 }
.map-canvas :deep(button.map-attack-marker) { cursor:grab; touch-action:none }
.map-canvas :deep(.map-attack-marker[aria-pressed="true"]) { box-shadow:0 0 0 3px #14212c,0 0 0 5px white; z-index:2 }
</style>
