import { chromium } from 'playwright'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

// Uses the real relay and a local development server with temporary databases.
describe.skipIf(process.env.DOOT_BOTS_E2E !== '1')('Birthday test room with bots and one human', () => {
  it('keeps six identities through BRAINS, TIER MATCH, DRAW and PHOTO ROYALE and disposes the bots', async () => {
    const base = process.env.DOOT_BOARD_URL ?? 'http://127.0.0.1:3112'
    const browser = await chromium.launch({ channel: 'msedge', args: ['--no-proxy-server'] })
    const button = (page: import('playwright').Page, name: string) => page.getByRole('button', { name, exact: true })
    try {
      const owner = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
      await Promise.all([owner, mobile].map(c => c.route('https://fonts.googleapis.com/**', r => r.abort())))
      const signup = await owner.request.post(base + '/api/auth/sign-up/email', {
        headers: { Origin: base }, data: { name: 'Testhost', email: crypto.randomUUID() + '@example.invalid', password: crypto.randomUUID() },
      })
      expect(signup.ok()).toBe(true)
      const png = await sharp({ create: { width: 12, height: 16, channels: 3, background: '#448844' } }).png().toBuffer()
      const upload = await owner.request.post(base + '/api/media', { headers: { 'content-type': 'image/png' }, data: png })
      expect(upload.ok()).toBe(true)
      const { id: imageId } = await upload.json()
      const board = { version: 1, title: 'Bot-Test', categories: [{ id: 'one', name: 'Test', cells: [
        { id: 'brains', label: 'Quiz', value: 100, target: { kind: 'builtin', game: 'brains', brains: { prompt: 'Welche Zahl?', options: [1,2,3,4].map(n => ({ label: String(n) })), correct: 0 } } },
        { id: 'tier', label: 'Tier', value: 0, target: { kind: 'builtin', game: 'tier-match', 'tier-match': { title: 'TIER MATCH', prompt: 'Sortieren', description: '', timer: 90, objects: [{ id: 'object', name: 'Testobjekt', imageId, tier: 'S' }] } } },
        { id: 'draw', label: 'Zeichnen', value: 0, target: { kind: 'builtin', game: 'draw' } },
        { id: 'photo', label: 'Fotos', value: 700, target: { kind: 'builtin', game: 'photo-royale', 'photo-royale': { title: 'PHOTO ROYALE', prompt: 'Testfoto', uploadSeconds: 90, voteSeconds: 40, hostWeight: 5 } } },
      ] }] }
      const saved = await owner.request.post(base + '/api/playlists', { data: { name: board.title, board } })
      expect(saved.ok()).toBe(true)
      const { id } = await saved.json()
      const normal = await owner.newPage()
      const host = await owner.newPage()
      await normal.goto(`${base}/host/playlist/${id}`, { waitUntil: 'domcontentloaded' })
      await normal.getByRole('link', { name: 'Entwicklungstestraum öffnen' }).waitFor()
      await host.goto(`${base}/host/playlist/${id}?test=1`, { waitUntil: 'domcontentloaded' })
      const room = (await host.locator('.bar-right .code').innerText()).trim()
      expect(room).not.toBe((await normal.locator('.bar-right .code').innerText()).trim())
      expect(await normal.locator('.test-menu').count()).toBe(0)
      const anonymous = await mobile.request.get(`${base}/api/playlists/${id}?test=1`)
      expect(anonymous.status()).toBe(404)
      expect((await (await owner.request.get(`${base}/api/playlists/${id}?test=1`)).json()).mediaUrls).toEqual({})
      await button(host, 'Bot-Anzahl anwenden').click()
      const phone = await mobile.newPage()
      await phone.goto(`${base}/play/${room}`, { waitUntil: 'domcontentloaded' })
      await phone.getByLabel('Your display name').fill('Mensch')
      await button(phone, 'Join game').click()
      await expect.poll(() => host.locator('.test-roster li').count(), { timeout: 35000 }).toBe(6)
      await phone.locator('.phone-lobby').waitFor()
      await button(host, 'Gameshow starten').click()
      const start = (field: string) => host.locator(`.cell[data-field-id="${field}"]`).getByRole('button', { name: 'Feld starten' }).click()
      const finish = async () => {
        await button(host, 'Final results').click()
        await host.getByRole('button', { name: /Zurück zum Board/ }).click()
      }
      await host.getByLabel('Automatische Antworten').uncheck()
      await start('brains')
      await phone.locator('.opt').first().waitFor()
      await button(host, 'Bots jetzt antworten lassen').click()
      await host.getByText('5 / 6', { exact: false }).first().waitFor({ timeout: 15000 }).catch(async () => {
        // The Guess block also displays the same tally as a plain count.
        await host.getByText(/5.*locked in|5.*answers|5.*submitted/i).first().waitFor({ timeout: 7000 })
      })
      await phone.locator('.opt').first().click()
      await button(phone, 'Lock it in').click()
      await button(host, 'Reveal').click()
      await finish()
      await host.locator('.standings').getByText(/Mensch/).waitFor()

      await host.getByLabel('Automatische Antworten').check()
      await host.getByLabel('Antworttempo').selectOption('instant')
      await start('tier')
      await button(host, 'TIER MATCH starten').click()
      await host.getByText('5/6 Rankings bestätigt', { exact: true }).waitFor()
      expect(await phone.getByText('0/1 zugeordnet', { exact: true }).isVisible()).toBe(true)
      await button(host, 'Eingabe beenden').click()
      await finish()

      await start('draw')
      await button(host, 'Collect answers').click()
      await host.locator('.lcount').filter({ hasText: /5\s*\/\s*6/ }).waitFor()
      await button(host, 'Lock answers').click()
      await host.getByRole('button', { name: /Start the vote/ }).click()
      await button(host, 'Open voting').click()
      await host.locator('.lcount').filter({ hasText: /5\s*\/\s*6/ }).waitFor()
      await button(host, 'Lock voting').click()
      await button(host, 'Reveal').click()
      await finish()

      await start('photo')
      await host.getByText('5 gültige Einreichungen', { exact: true }).waitFor({ timeout: 35000 })
      await button(host, 'Upload beenden').click()
      for (let duel = 0; duel < 4; duel++) {
        const match = phone.locator('.photo-duel')
        await button(phone, 'Für Bild B').click()
        await button(host, 'Bild A ×5').click()
        await host.getByText('5 abgegeben', { exact: true }).waitFor()
        expect(await match.locator('.owner').count()).toBe(0)
        await button(host, 'Abstimmung beenden').click()
        await button(host, 'Ergebnis enthüllen').click()
        if (duel === 0) {
          await host.locator('.vote-names li').first().waitFor()
          expect(await host.locator('.host-vote').count()).toBe(0)
          await host.locator('.host-vote').waitFor({ timeout: 10000 })
        } else await button(host, 'Enthüllung überspringen').click()
        if (duel < 3) await button(host, 'Nächstes Duell starten').click()
      }
      await button(host, 'Runde abschließen').click()
      await host.locator('.standings').getByText(/^(700|800) Punkte$/).waitFor()
      expect(await host.locator('.cell.done').count()).toBe(4)
      await button(host, 'Alle Bots entfernen').click()
      await expect.poll(() => host.locator('.test-roster .identity-name').allTextContents()).toEqual(['Mensch'])
      await host.getByRole('link', { name: 'Testraum verlassen' }).click()
      await host.waitForURL(/\/playlists$/)
      expect((await (await owner.request.get(`${base}/api/playlists/${id}`)).json()).board).toEqual(board)
    } finally { await browser.close() }
  }, 165000)
})
