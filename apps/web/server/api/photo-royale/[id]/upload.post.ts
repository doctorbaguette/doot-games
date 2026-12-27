import { MAX_MEDIA_BYTES } from '../../../utils/media-repo'
import { photoContext, photoRoute } from '../../../utils/photo-royale-http'
import { normalizeRoyaleImage, readRoyaleUpload } from '../../../utils/photo-royale-image'
import { photoRoyaleRepo } from '../../../utils/photo-royale-repo'

export default photoRoute(async event => {
  const { id, secret } = photoContext(event)
  const repo = await photoRoyaleRepo()
  await repo.authorizeUpload(id, secret)
  const data = await readRoyaleUpload(event.node.req, MAX_MEDIA_BYTES)
  const image = await normalizeRoyaleImage(data, getHeader(event, 'content-type') ?? '')
  await repo.upload(id, secret, image)
  return repo.view(id, secret, false)
})
