import { createDefaultBoard } from '@doot-games/sdk'

/** Fetch one playlist by id (its ordered game ids). Private playlists are visible
 *  only to their owner; unlisted/public to anyone with the link (so a host can run
 *  an unlisted lineup without logging in). */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const test = getQuery(event).test === '1'
  const testImages = test && getQuery(event).images === '1'
  if (test && !import.meta.dev) throw createError({ statusCode: 404 })
  const local = id === localBoardId
  const owner = local ? requireLocalBoard(event) : (await optionalUser(event))?.id ?? null
  let playlist = await getPlaylist(id, owner, !test || testImages)
  if (local && !playlist) {
    const board = createDefaultBoard()
    return { id, name: board.title, board, mediaUrls: {}, isOwner: true, testRoom: test, testImages }
  }
  if (!playlist) throw createError({ statusCode: 404, statusMessage: 'Playlist not found' })
  const isOwner = !!playlist.ownerId && playlist.ownerId === owner
  if (test && (!playlist.board || !isOwner)) throw createError({ statusCode: 404 })
  return { ...playlist, isOwner, testRoom: test, testImages }
})
