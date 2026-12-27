import { PhotoError } from '../../../../utils/photo-royale-game'
import { photoContext, photoRoute } from '../../../../utils/photo-royale-http'
import { photoIdPattern, photoRoyaleRepo } from '../../../../utils/photo-royale-repo'

export default photoRoute(async event => {
  const { id, host, secret } = photoContext(event)
  const image = getRouterParam(event, 'image')
  if (!image || !photoIdPattern.test(image)) throw new PhotoError(404, 'Unbekanntes Foto.')
  const data = await (await photoRoyaleRepo()).media(id, secret, host, image, getQuery(event).presentation === '1')
  setHeader(event, 'Content-Type', 'image/jpeg')
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  return data
})
