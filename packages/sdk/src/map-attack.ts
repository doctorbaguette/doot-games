import { z } from 'zod'

// Keep a fully matched reveal small enough for a 15-bot room and one phone.
export const MAP_ATTACK_MAX_LOCATIONS = 32
export const MAP_ATTACK_MAX_LAT = 85.051128
export const mapAttackCoordinateSchema = z.object({
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-MAP_ATTACK_MAX_LAT).max(MAP_ATTACK_MAX_LAT),
}).strict()
export const mapAttackBoundsSchema = z.object({
  west: mapAttackCoordinateSchema.shape.lng,
  east: mapAttackCoordinateSchema.shape.lng,
  south: mapAttackCoordinateSchema.shape.lat,
  north: mapAttackCoordinateSchema.shape.lat,
}).strict().refine(b => b.west < b.east && b.south < b.north, 'Der Kartenbereich braucht gültige Südwest- und Nordost-Grenzen.')
export const mapAttackDistanceSchema = z.number().min(0).max(20_040_000)
export const mapAttackSettingsSchema = z.object({
  title: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(2000),
  description: z.string().max(2000).default(''),
  mode: z.enum(['pinpoint', 'find-all']),
  timer: z.number().int().min(5).max(600).default(120),
  start: mapAttackCoordinateSchema.extend({ zoom: z.number().min(0).max(22) }),
  bounds: mapAttackBoundsSchema.optional(),
  style: z.enum(['normal', 'unlabeled']).default('normal'),
  fullDistance: mapAttackDistanceSchema.default(25),
  zeroDistance: mapAttackDistanceSchema.default(500),
  radius: mapAttackDistanceSchema.refine(n => n > 0, 'Der Trefferradius muss größer als null sein.').default(200),
})
export const mapAttackSolutionSchema = z.array(mapAttackCoordinateSchema.extend({
  name: z.string().trim().max(120).optional(),
})).max(MAP_ATTACK_MAX_LOCATIONS)
export type MapAttackCoordinate = z.infer<typeof mapAttackCoordinateSchema>
export type MapAttackBounds = z.infer<typeof mapAttackBoundsSchema>
export type MapAttackSettings = z.infer<typeof mapAttackSettingsSchema>
export type MapAttackLocation = z.infer<typeof mapAttackSolutionSchema>[number]

export function withinMapAttackBounds(pin: MapAttackCoordinate, bounds?: MapAttackBounds) {
  return !bounds || (pin.lng >= bounds.west && pin.lng <= bounds.east && pin.lat >= bounds.south && pin.lat <= bounds.north)
}

export function uniqueMapAttackCoordinates(pins: MapAttackCoordinate[]) {
  return new Set(pins.map(({ lng, lat }) => `${lng === 180 ? -180 : lng},${lat}`)).size === pins.length
}

export function validateMapAttackSettings(config: MapAttackSettings, ctx: z.RefinementCtx) {
  if (config.mode === 'pinpoint' && config.zeroDistance <= config.fullDistance) {
    ctx.addIssue({ code: 'custom', path: ['zeroDistance'], message: 'Die Nullpunktdistanz muss größer als die Volltrefferdistanz sein.' })
  }
  if (!withinMapAttackBounds(config.start, config.bounds)) {
    ctx.addIssue({ code: 'custom', path: ['start'], message: 'Die Startposition muss im erlaubten Kartenbereich liegen.' })
  }
}

export function validateMapAttackSolution(config: MapAttackSettings & { solution: MapAttackLocation[] }, ctx: z.RefinementCtx) {
  validateMapAttackSettings(config, ctx)
  const { mode, solution, bounds } = config
  const issue = (message: string) => ctx.addIssue({ code: 'custom', path: ['solution'], message })
  if (mode === 'pinpoint' && solution.length !== 1) issue('PINPOINT braucht genau einen Lösungsstandort.')
  if (mode === 'find-all' && solution.length < 2) issue('FIND THEM ALL braucht mindestens zwei Lösungsstandorte.')
  if (!uniqueMapAttackCoordinates(solution)) issue('Jeder Lösungsstandort braucht eigene Koordinaten.')
  if (!solution.every(pin => withinMapAttackBounds(pin, bounds))) issue('Alle Lösungsstandorte müssen im erlaubten Kartenbereich liegen.')
}

export function defaultMapAttackSettings(): MapAttackSettings {
  return {
    title: 'MAP ATTACK', prompt: 'Markiere den gesuchten Ort auf der Karte.', description: '',
    mode: 'pinpoint', timer: 120, style: 'normal', start: { lng: 11.077, lat: 49.454, zoom: 12 },
    fullDistance: 25, zeroDistance: 500, radius: 200,
  }
}
