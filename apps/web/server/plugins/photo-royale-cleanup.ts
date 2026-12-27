import { photoRoyaleRepo } from '../utils/photo-royale-repo'

export default defineNitroPlugin(app => {
  const sweep = () => {
    void photoRoyaleRepo().then(repo => repo.sweep()).catch(() => {
      console.warn('[photo-royale] Temporäre Fotos konnten nicht bereinigt werden.')
    })
  }
  const first = setTimeout(sweep, 3000)
  first.unref()
  const timer = setInterval(sweep, 15 * 60 * 1000)
  timer.unref()
  app.hooks.hookOnce('close', () => { clearTimeout(first); clearInterval(timer) })
})
