/** Update a playlist in place - owner only. */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  const local = id === localBoardId
  const owner = local ? requireLocalBoard(event) : (await requireUser(event)).id
  const parsed = playlistInputSchema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid playlist', data: parsed.error.issues })
  }
  if (local) {
    if (!parsed.data.board) throw createError({ statusCode: 400, message: 'Ein Gameshow-Board ist erforderlich.' })
    await createPlaylist(parsed.data, owner, id)
  }
  const updated = await updatePlaylist(id, owner, parsed.data)
  if (!updated) throw createError({ statusCode: 404, statusMessage: 'Playlist not found' })
  return { id }
})
