export default defineEventHandler(event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  return { enabled: isLocalBoardRequest(event) }
})
