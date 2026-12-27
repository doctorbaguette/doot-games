import {
  MAP_ATTACK_MAX_LAT, MAP_ATTACK_MAX_LOCATIONS, mapAttackCoordinateSchema, mapAttackSettingsSchema,
  uniqueMapAttackCoordinates, withinMapAttackBounds, z, type MapAttackCoordinate, type MapAttackLocation,
} from '@doot-games/sdk'

export const EARTH_RADIUS = 6_371_008.8
const radians = Math.PI / 180

export const mapAttackPublicSchema = mapAttackSettingsSchema.extend({
  pinCount: z.number().int().min(1).max(MAP_ATTACK_MAX_LOCATIONS),
  image: z.string(),
  maxPoints: z.number().int().min(0).max(1_000_000),
  hostKey: z.string().length(44).optional(),
})
export type MapAttackPublic = z.infer<typeof mapAttackPublicSchema>
const inputSchema = z.object({
  pins: z.array(mapAttackCoordinateSchema).max(MAP_ATTACK_MAX_LOCATIONS),
  confirmed: z.boolean(),
}).strict()
export type MapAttackInput = z.infer<typeof inputSchema>

export function readMapAttackInput(content: Pick<MapAttackPublic, 'pinCount' | 'bounds'>, input: unknown): MapAttackInput | undefined {
  const parsed = inputSchema.safeParse(input)
  if (!parsed.success) return
  const { pins, confirmed } = parsed.data
  if (pins.length > content.pinCount || (confirmed && pins.length !== content.pinCount)) return
  if (!uniqueMapAttackCoordinates(pins) || !pins.every(pin => withinMapAttackBounds(pin, content.bounds))) return
  return parsed.data
}

export function mapDistance(a: MapAttackCoordinate, b: MapAttackCoordinate) {
  const dLat = (b.lat - a.lat) * radians
  const dLng = (b.lng - a.lng) * radians
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(Math.min(1, h)))
}

export function mapAttackRadiusPath(center: MapAttackCoordinate, meters: number): MapAttackCoordinate[] {
  const angle = meters / EARTH_RADIUS
  const lat = center.lat * radians
  let previous = center.lng
  return Array.from({ length: 97 }, (_, i) => {
    const bearing = i * Math.PI / 48
    const lat2 = Math.asin(Math.sin(lat) * Math.cos(angle) + Math.cos(lat) * Math.sin(angle) * Math.cos(bearing))
    const delta = Math.atan2(Math.sin(bearing) * Math.sin(angle) * Math.cos(lat), Math.cos(angle) - Math.sin(lat) * Math.sin(lat2))
    const lng = nearestMapLongitude(center.lng + delta / radians, previous)
    previous = lng
    return { lng, lat: Math.max(-MAP_ATTACK_MAX_LAT, Math.min(MAP_ATTACK_MAX_LAT, lat2 / radians)) }
  })
}

export function nearestMapLongitude(lng: number, anchor: number) {
  return lng + 360 * Math.round((anchor - lng) / 360)
}

export function wrapMapLongitude(lng: number) {
  return lng >= -180 && lng <= 180 ? lng : nearestMapLongitude(lng, 0)
}

export interface MapAttackMatch { pin: number; location: number; distance: number }

// Rectangular Hungarian assignment. Each pin may instead use a dummy column.
// The dummy cost exceeds any sum of real (normalized) edge costs, so the
// optimum maximizes hits before minimizing distance. Absent edges cost Infinity.
export function matchMapAttackPins(pins: MapAttackCoordinate[], locations: MapAttackCoordinate[], radius: number): MapAttackMatch[] {
  const order = pins.map((pin, index) => ({ ...pin, index })).sort((a, b) => a.lng - b.lng || a.lat - b.lat)
  const distances = order.map(pin => locations.map(location => mapDistance(pin, location)))
  const n = pins.length
  const m = locations.length + n
  const u = new Float64Array(n + 1)
  const v = new Float64Array(m + 1)
  const owner = new Int32Array(m + 1)
  const previous = new Int32Array(m + 1)
  const dummyCost = n + 1
  const inside = (distance: number) => distance <= radius + 1e-8
  const cost = (row: number, column: number) => {
    if (column > locations.length) return dummyCost
    const distance = distances[row - 1]![column - 1]!
    return inside(distance) ? distance / (radius + 1e-8) : Infinity
  }
  for (let row = 1; row <= n; row++) {
    owner[0] = row
    let column = 0
    const min = new Float64Array(m + 1).fill(Infinity)
    const used = new Uint8Array(m + 1)
    do {
      used[column] = 1
      const current = owner[column]!
      let step = Infinity
      let next = 0
      // Strict comparisons and a fixed traversal order resolve equal edges.
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue
        const reduced = cost(current, j) - u[current]! - v[j]!
        if (reduced < min[j]!) {
          min[j] = reduced
          previous[j] = column
        }
        if (min[j]! < step) {
          step = min[j]!
          next = j
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[owner[j]!] = u[owner[j]!]! + step
          v[j] = v[j]! - step
        } else min[j] = min[j]! - step
      }
      column = next
    } while (owner[column])
    do {
      const parent = previous[column]!
      owner[column] = owner[parent]!
      column = parent
    } while (column)
  }
  return locations.flatMap((_, location) => {
    const row = owner[location + 1]! - 1
    return row < 0 ? [] : [{ pin: order[row]!.index, location, distance: distances[row]![location]! }]
  })
}

export function mapAttackMatches(content: MapAttackPublic, locations: MapAttackLocation[], pins: MapAttackCoordinate[]) {
  if (content.mode === 'find-all') return matchMapAttackPins(pins, locations, content.radius)
  return pins[0] && locations[0] ? [{ pin: 0, location: 0, distance: mapDistance(pins[0], locations[0]) }] : []
}

export function scoreMapAttack(content: MapAttackPublic, locations: MapAttackLocation[], pins: MapAttackCoordinate[]) {
  const { mode, maxPoints, pinCount, fullDistance, zeroDistance } = content
  const matches = mapAttackMatches(content, locations, pins)
  const distance = mode === 'pinpoint' ? matches[0]?.distance ?? null : null
  const hits = mode === 'find-all' ? matches.length : 0
  const factor = mode === 'find-all' ? hits / pinCount
    : distance === null ? 0 : distance <= fullDistance ? 1 : (zeroDistance - distance) / (zeroDistance - fullDistance)
  return {
    pins, hits, distance,
    points: Math.round(maxPoints * Math.max(0, Math.min(1, factor))),
    totalDistance: matches.reduce((sum, match) => sum + match.distance, 0),
    missingPins: pinCount - pins.length,
    unscoredPins: pins.length - (mode === 'find-all' ? hits : factor > 0 ? 1 : 0),
  }
}

export type MapAttackScore = ReturnType<typeof scoreMapAttack>
export interface MapAttackRow extends MapAttackScore { id: string; name: string; rank: number }
export interface MapAttackReveal { solution: MapAttackLocation[]; rankings: MapAttackRow[] }

export function rankMapAttack(content: MapAttackPublic, solution: MapAttackLocation[], players: { id: string; name: string }[], inputs: Map<string, unknown>): MapAttackReveal {
  const compare = (a: MapAttackScore, b: MapAttackScore) => content.mode === 'find-all'
    ? b.hits - a.hits || a.totalDistance - b.totalDistance
    : b.points - a.points || ((a.distance ?? Infinity) - (b.distance ?? Infinity) || 0)
  const rankings = players.map(({ id, name }) => ({
    id, name, rank: 0, ...scoreMapAttack(content, solution, readMapAttackInput(content, inputs.get(id))?.pins ?? []),
  })).sort((a, b) => compare(a, b) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
  rankings.forEach((row, i) => { row.rank = i && compare(row, rankings[i - 1]!) === 0 ? rankings[i - 1]!.rank : i + 1 })
  return { solution, rankings }
}

export function formatMapDistance(meters: number) {
  return meters >= 1000 ? `${(meters / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} km`
    : `${meters.toLocaleString('de-DE', { maximumFractionDigits: 1 })} m`
}

export function mapAttackBotInput(value: unknown, random: () => number): MapAttackInput | undefined {
  const parsed = mapAttackPublicSchema.safeParse(value)
  if (!parsed.success) return
  const { bounds, start, pinCount } = parsed.data
  // Sample the central part of a phone viewport at the public zoom. Latitude
  // coverage shrinks with Mercator scale, so bots stay near what a phone sees.
  const degreePerPixel = 360 / (512 * 2 ** start.zoom)
  const lngSpan = degreePerPixel * 130
  const latSpan = degreePerPixel * 150 * Math.cos(start.lat * radians)
  const { west, east, south, north } = bounds ?? {
    west: start.lng - lngSpan, east: start.lng + lngSpan,
    south: Math.max(-MAP_ATTACK_MAX_LAT, start.lat - latSpan), north: Math.min(MAP_ATTACK_MAX_LAT, start.lat + latSpan),
  }
  const pins: MapAttackCoordinate[] = []
  for (let i = 0; i < pinCount * 8 && pins.length < pinCount; i++) {
    const lng = west + random() * (east - west)
    const pin = { lng: wrapMapLongitude(lng), lat: south + random() * (north - south) }
    if (uniqueMapAttackCoordinates([...pins, pin])) pins.push(pin)
  }
  return readMapAttackInput(parsed.data, { pins, confirmed: true })
}
