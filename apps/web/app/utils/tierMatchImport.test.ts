import { describe, expect, it } from 'vitest'
import { matchTierMatchImages, readTierMatchFolder } from './tierMatchImport'

function file(path: string, value: string) {
  const result = new File([value], path.split('/').at(-1)!)
  Object.defineProperty(result, 'webkitRelativePath', { value: `ranking/${path}` })
  return result
}

describe('TIER MATCH folder import', () => {
  const manifest = file('characters.json', JSON.stringify([{ id: 'one', name: 'One', image: 'characters/one.png' }]))
  const image = file('characters/one.png', 'image')
  const reference = file('PRIVATE-reference.webp', 'reference')

  it('resolves images and the solution while preserving IDs', async () => {
    const key = file('PRIVATE-answer-key.json', '{"assignments":{"one":"S"}}')
    await expect(readTierMatchFolder([manifest, key, image, reference])).resolves.toEqual({
      objects: [{ id: 'one', name: 'One', tier: 'S', file: image }], reference,
    })
  })

  it('rejects mismatched solutions and missing images before uploading', async () => {
    const badKey = file('PRIVATE-answer-key.json', '{"two":"A"}')
    await expect(readTierMatchFolder([manifest, badKey, image])).rejects.toThrow('übereinstimmen')
    const key = file('PRIVATE-answer-key.json', '{"one":"A"}')
    await expect(readTierMatchFolder([manifest, key])).rejects.toThrow('Das Bild für One fehlt.')
  })

  it('matches stable IDs and normalized names without changing rankings or guessing ambiguous files', () => {
    const cartman = file('characters/cartman.webp', 'cartman image')
    const wendy = file('Wendy_Testaburger.JPEG', 'wendy image')
    const objects = [
      { id: 'cartman', name: 'Eric Cartman', tier: 'A' },
      { id: 'character-w', name: 'Wendy Testaburger', tier: 'S' },
      { id: 'chef', name: 'Chef', tier: 'B' },
    ] as const
    expect(matchTierMatchImages([cartman, wendy, file('Chef.png', 'one'), file('Chef.webp', 'two')], [...objects])).toEqual([
      { object: objects[0], file: cartman }, { object: objects[1], file: wendy }, { object: objects[2], file: undefined },
    ])
    expect(objects.map(object => object.tier)).toEqual(['A', 'S', 'B'])
  })
})
