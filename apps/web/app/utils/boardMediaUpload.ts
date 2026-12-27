const mediaTypes = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' } as const

export function boardImageType(file: File) {
  const extension = /\.([^.]+)$/.exec(file.name)?.[1]?.toLowerCase() ?? ''
  return Object.hasOwn(mediaTypes, extension) ? mediaTypes[extension as keyof typeof mediaTypes] : undefined
}

export function boardImageName(filename: string) {
  return filename.replace(/\.[^.]+$/, '').trim()
}

export function boardImageNameKey(name: string) {
  return name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

export async function uploadBoardMedia(file: File, type: string = file.type || boardImageType(file) || '', reuse = false) {
  if (!(Object.values(mediaTypes) as string[]).includes(type) || !file.size || file.size > 5 * 1024 * 1024) {
    throw new Error('Bitte PNG, JPEG, GIF oder WebP mit höchstens 5 MB auswählen.')
  }
  const query = { ...(reuse ? { reuse: '1' } : {}), ...(location.pathname === '/boards/local-board' ? { localBoard: '1' } : {}) }
  return $fetch<{ id: string }>('/api/media', {
    query,
    method: 'POST', body: file, headers: { 'content-type': type, 'x-file-name': encodeURIComponent(file.name) },
  })
}
