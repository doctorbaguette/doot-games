import { photoContext, photoRoute } from '../../../utils/photo-royale-http'
import { photoRoyaleRepo } from '../../../utils/photo-royale-repo'

export default photoRoute(async event => {
  const { id, host, secret } = photoContext(event)
  const repo = await photoRoyaleRepo()
  return getQuery(event).presentation === '1' ? repo.presentation(id) : repo.view(id, secret, host)
})
