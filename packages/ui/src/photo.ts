/**
 * Compress a picked photo to a JPEG data URL that fits the relay budget, entirely
 * on-device. Doot's collected/shared photos ride the relay as ephemeral data URLs
 * (never object storage), so they must be small; this re-encodes at the best
 * size/quality under a character budget and never touches the network.
 *
 * Shared by the `collect` block and any second-screen photo share. Browser-only
 * (uses canvas / Image / FileReader).
 */

/** Default data-URL character budget for a relay-carried photo (~56 KB of base64,
 *  comfortably under a single relay message + TTL). */
export const PHOTO_BUDGET = 56000
const PHOTO_SIZES = [1024, 880, 760, 640, 540, 460, 380]
const PHOTO_QUALITIES = [0.72, 0.62, 0.52, 0.44, 0.36]

function decodePhoto(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('decode'))
    image.src = src
  })
}

/** Prepare a game photo for the projector and remove metadata before upload. */
export async function prepareGalleryPhoto(file: File): Promise<Blob> {
  const format = /\.(?:jpe?g|png|webp|heic|heif)$/i.test(file.name)
    || ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(file.type)
  if (!format) throw new Error('Bitte JPEG, PNG, WebP oder ein unterstütztes HEIC-/HEIF-Foto wählen.')
  if (!file.size || file.size > 40 * 1024 * 1024) throw new Error('Diese Datei ist leer oder größer als 40 MB.')
  const url = URL.createObjectURL(file)
  try {
    let image: HTMLImageElement
    try { image = await decodePhoto(url) }
    catch { throw new Error('Der Browser kann dieses Bild nicht öffnen. Exportiere HEIC/HEIF bei Bedarf als JPEG.') }
    const canvas = document.createElement('canvas')
    for (const limit of [1920, 1440, 1080]) {
      const ratio = Math.min(1, limit / Math.max(image.naturalWidth, image.naturalHeight))
      canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
      const context = canvas.getContext('2d')
      if (!context) break
      context.fillStyle = '#15151b'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const photo = await new Promise<Blob | null>(resolve => {
        try { canvas.toBlob(resolve, 'image/jpeg', .88) } catch { resolve(null) }
      })
      if (photo && photo.size <= 2 * 1024 * 1024) return photo
    }
    const nativeType = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    if (nativeType && file.size <= 5 * 1024 * 1024) return file
    throw new Error('Das Bild konnte nicht komprimiert werden. Bitte eine andere Datei wählen.')
  } finally { URL.revokeObjectURL(url) }
}

/** Read a File, then re-encode to the largest JPEG data URL that fits `budget`.
 *  Falls back to the smallest attempt if even that is somehow over budget. */
export async function compressPhoto(file: File, budget = PHOTO_BUDGET): Promise<string> {
  const dataUrl = await new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result as string)
    r.onerror = () => rej(new Error('read'))
    r.readAsDataURL(file)
  })
  const img = await decodePhoto(dataUrl)
  let smallest = ''
  for (const max of PHOTO_SIZES) {
    const scale = Math.min(1, max / Math.max(img.width || max, img.height || max))
    const w = Math.max(1, Math.round((img.width || max) * scale))
    const h = Math.max(1, Math.round((img.height || max) * scale))
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    if (!ctx) return smallest || dataUrl
    ctx.drawImage(img, 0, 0, w, h)
    for (const q of PHOTO_QUALITIES) {
      const out = c.toDataURL('image/jpeg', q)
      smallest = out // each step is smaller than the last; keep the latest as fallback
      if (out.length <= budget) return out
    }
  }
  return smallest || dataUrl
}
