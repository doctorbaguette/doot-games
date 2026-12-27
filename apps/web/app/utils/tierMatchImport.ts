import { tierMatchAssignmentsSchema, tierMatchObjectSchema, z, type BoardTierMatch } from '@doot-games/sdk'
import { boardImageName, boardImageNameKey, boardImageType } from './boardMediaUpload'

const manifestSchema = z.array(tierMatchObjectSchema.extend({ image: z.string().min(1) })).min(1)

export async function readTierMatchFolder(files: File[]) {
  const relative = new Map(files.map(file => [file.webkitRelativePath.split('/').slice(1).join('/'), file]))
  const manifest = relative.get('characters.json')
  const answerKey = relative.get('PRIVATE-answer-key.json')
  if (!manifest || !answerKey) throw new Error('Der Ordner braucht characters.json und PRIVATE-answer-key.json.')
  const rawManifest = JSON.parse(await manifest.text())
  const rawKey = JSON.parse(await answerKey.text())
  const objects = manifestSchema.parse(rawManifest?.characters ?? rawManifest)
  const tiers = tierMatchAssignmentsSchema.parse(rawKey?.assignments ?? rawKey)
  const ids = new Set(objects.map(object => object.id))
  if (ids.size !== objects.length || ids.size !== Object.keys(tiers).length || objects.some(object => !Object.hasOwn(tiers, object.id))) {
    throw new Error('Die Objekt-IDs müssen eindeutig sein und mit dem Lösungsschlüssel übereinstimmen.')
  }
  return {
    objects: objects.map(({ id, name, image }) => {
      const file = relative.get(image.startsWith('characters/') ? image : `characters/${image}`)
      if (!file) throw new Error(`Das Bild für ${name} fehlt.`)
      return { id, name, tier: tiers[id]!, file }
    }),
    reference: relative.get('PRIVATE-reference.webp'),
  }
}

export function tierMatchMediaType(file: File) {
  const type = boardImageType(file)
  if (!type || file.size === 0 || file.size > 5 * 1024 * 1024) throw new Error(`Ungültiges Bild: ${file.name} (PNG, JPEG, GIF oder WebP bis 5 MB).`)
  return type
}

/** Use stable IDs first. Leave ambiguous matches for the editor to resolve. */
export function matchTierMatchImages(files: File[], objects: BoardTierMatch['objects']) {
  const byName = new Map<string, File[]>()
  for (const file of files) {
    if (!boardImageType(file)) continue
    const key = boardImageNameKey(boardImageName(file.name))
    if (key) byName.set(key, [...(byName.get(key) ?? []), file])
  }
  const candidates = objects.map(object => {
    const matches = byName.get(boardImageNameKey(object.id)) ?? byName.get(boardImageNameKey(object.name)) ?? []
    return { object, file: matches.length === 1 ? matches[0] : undefined }
  })
  return candidates.map(({ object, file }) => ({
    object,
    file: file && candidates.every(candidate => candidate.object === object || candidate.file !== file) ? file : undefined,
  }))
}
