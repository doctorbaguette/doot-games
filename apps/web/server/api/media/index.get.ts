import { listMedia } from '../../utils/media-repo'
export default defineEventHandler(async event => {
  const owner = getQuery(event).localBoard === '1' ? requireLocalBoard(event) : (await requireUser(event)).id
  return listMedia(owner)
})
