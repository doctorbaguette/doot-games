import { randomBytes } from 'node:crypto'
import sharp from 'sharp'
import { chromium } from 'playwright'
import { describe, expect, it } from 'vitest'

const origin = process.env.DOOT_BOARD_URL ?? 'http://127.0.0.1:3109'

// Run against a development server with separate temporary test databases.
describe.skipIf(process.env.DOOT_PHOTO_ROYALE_E2E !== '1')('PHOTO ROYALE browser and HTTP', () => {
  it('presents the real duel component at desktop and mobile widths', async () => {
    const browser = await chromium.launch({ channel: 'msedge' })
    try {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      await context.route('https://fonts.googleapis.com/**', route => route.abort())
      const page = await context.newPage()
      await page.goto(`${origin}/dev/photo-royale`, { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: 'Zum Duell wechseln' }).click()
      await page.locator('.duel-photo img').first().waitFor({ timeout: 35000 })
      expect(await page.locator('.duel-photo img').count()).toBe(2)
      expect(await page.locator('.owner').count()).toBe(0)
      expect(await page.locator('.vote-total').count()).toBe(0)
      await page.getByRole('button', { name: 'Abstimmung beenden' }).click()
      await page.getByRole('button', { name: 'Ergebnis enthüllen' }).click()
      expect(await page.locator('.owner').allTextContents()).toEqual(['Nora', 'Robin'])
      expect(await page.locator('.vote-total').allTextContents()).toEqual(['0', '0'])
      await page.locator('.vote-names li').first().waitFor()
      expect(await page.locator('.host-vote').count()).toBe(0)
      await expect.poll(() => page.locator('.vote-total').allTextContents(), { timeout: 7000 }).toEqual(['5', '2'])
      expect(await page.locator('.host-vote').innerText()).toBe('Host ×3')
      await page.getByRole('button', { name: 'Vorschau neu starten' }).click()
      await page.getByRole('button', { name: 'Handyansicht' }).click()
      for (const width of [320, 375, 390, 430]) {
        await page.setViewportSize({ width, height: 800 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      }
      await page.getByRole('button', { name: 'Bild B vergrößern' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Schließen' }).click()
      await page.getByRole('button', { name: 'Abstimmung beenden' }).click()
      await page.getByRole('button', { name: 'Ergebnis enthüllen' }).click()
      await page.getByRole('button', { name: 'Enthüllung überspringen' }).click()
      expect(await page.locator('.winner .vote-total').innerText()).toBe('5')
    } finally { await browser.close() }
  }, 90000)

  it('uses room-scoped cookies for uploads, replacement, votes and protected photos', async () => {
    const browser = await chromium.launch({ channel: 'msedge' })
    try {
      const host = await browser.newContext()
      const a = await browser.newContext()
      const b = await browser.newContext()
      const voter = await browser.newContext()
      const strangers = await browser.newContext()
      const id = randomBytes(16).toString('hex')
      const url = `${origin}/api/photo-royale/${id}`
      const hostUrl = url + '?host=1'
      const players = ['Marie', 'Sam', 'Riley'].map((name, i) => ({ id: 'guest-' + i, name }))
      const create = await host.request.post(hostUrl, { data: {
        action: 'create', room: 'PLAY', secret: randomBytes(32).toString('hex'),
        config: { title: 'PHOTO ROYALE', prompt: 'Galerie', uploadSeconds: 180, voteSeconds: 20, hostWeight: 3 },
        roster: { action: 'roster', players },
      } })
      expect(create.status(), await create.text()).toBe(200)
      for (const [i, player] of [a, b, voter].entries()) {
        const secret = randomBytes(32).toString('hex')
        const prepared = await player.request.post(url, { data: { action: 'prepare', secret } })
        const digest = (await prepared.json()).digest
        const allowed = await host.request.post(hostUrl, { data: { action: 'authorize', player: players[i]!.id, digest } })
        expect(allowed.status()).toBe(200)
        const join = await player.request.post(url, { data: { action: 'join', player: players[i]!.id, secret } })
        expect(join.status(), await join.text()).toBe(200)
      }
      expect((await strangers.request.get(url)).status()).toBe(401)
      const png = await sharp({ create: { width: 20, height: 30, channels: 3, background: '#8a471c' } }).png().toBuffer()
      const upload = (context: typeof a, data = png) => context.request.post(url + '/upload', { headers: { 'content-type': 'image/png' }, data })
      const photos = await Promise.all([upload(a), upload(b)])
      for (const response of photos) expect(response.status(), await response.text()).toBe(200)
      const previous = (await photos[0]!.json()).ownUrl
      const replaced = await upload(a)
      expect(replaced.ok(), await replaced.text()).toBe(true)
      const own = (await replaced.json()).ownUrl
      expect(own).not.toEqual(previous)
      expect((await a.request.get(origin + own)).status()).toBe(200)
      expect((await a.request.get(origin + previous)).status()).toBe(404)
      expect((await strangers.request.get(origin + own)).status()).toBe(401)
      expect((await b.request.get(origin + own)).status()).toBe(404)
      expect((await upload(voter, Buffer.from('not a photo'))).status()).toBe(415)
      expect((await upload(voter, Buffer.alloc(5 * 1024 * 1024 + 1))).status()).toBe(413)
      const cmd = async (data: object) => {
        const result = await host.request.post(hostUrl, { data, maxRetries: 1 })
        expect(result.ok(), await result.text()).toBe(true)
        return result.json()
      }
      const state = await cmd({ action: 'close-upload' })
      const match = state.duel.id
      const duel = (await (await voter.request.get(url)).json()).duel
      expect(duel.owners).toBeUndefined()
      expect(duel.votes).toBeUndefined()
      expect((await voter.request.get(origin + duel.pictures[0])).ok()).toBe(true)
      expect((await a.request.post(url, { data: { action: 'vote', match, side: 'A' } })).status()).toBe(403)
      expect((await voter.request.post(url, { data: { action: 'vote', match, side: 'B' } })).ok()).toBe(true)
      expect((await (await voter.request.get(url)).json()).choice).toBe('B')
      await cmd({ action: 'vote', match, side: 'A' })
      await cmd({ action: 'close-vote', match })
      const reveal = await cmd({ action: 'reveal', match })
      expect(reveal.duel.votes).toEqual([])
      const final = await cmd({ action: 'skip', match })
      expect(final.duel.votes).toEqual([{ name: 'Riley', side: 'B', weight: 1 }, { name: 'Host', side: 'A', weight: 3, host: true }])
      expect(final.duel.winner).toBe('A')
    } finally { await browser.close() }
  }, 90000)
})
