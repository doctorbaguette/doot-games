import { chromium, type Page } from 'playwright'
import sharp from 'sharp'
import { createDefaultBoard, defaultRatingModeration } from '@doot-games/sdk'
import { describe, expect, it } from 'vitest'
import { simulatedClaspRelay } from './simulatedClaspRelay.fixture'

describe.skipIf(process.env.DOOT_STAR_E2E !== '1')('STAR RATING through the 4×4 show', () => {
  it('plays eight films with phones, bots, host refresh, and a spectator', async () => {
    const base = process.env.DOOT_BOARD_URL ?? 'http://localhost:3000'
    const browser = await chromium.launch({ channel: 'msedge', args: ['--no-proxy-server'] })
    const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
    try {
      const relay = simulatedClaspRelay()
      const [owner, mobile, second, projector] = await Promise.all([
        browser.newContext(), browser.newContext({ viewport: { width: 390, height: 844 } }), browser.newContext(), browser.newContext(),
      ])
      await Promise.all([owner, mobile, second, projector].map(relay))
      const [host, phone, phone2, screen] = await Promise.all([owner.newPage(), mobile.newPage(), second.newPage(), projector.newPage()])
      const signup = await owner.request.post(base + '/api/auth/sign-up/email', {
        headers: { Origin: base }, data: { name: 'Filmregie', email: crypto.randomUUID() + '@example.invalid', password: crypto.randomUUID() },
      })
      expect(signup.ok()).toBe(true)
      const png = await sharp({ create: { width: 30, height: 45, channels: 3, background: '#37527b' } }).png().toBuffer()
      const media = await owner.request.post(base + '/api/media', { headers: { 'content-type': 'image/png' }, data: png })
      expect(media.ok()).toBe(true)
      const { id: imageId } = await media.json()
      const board = createDefaultBoard()
      board.slots[0] = { id: 'rating', label: 'Geschmackssache', value: 800, target: { kind: 'builtin', game: 'star-rating',
        'star-rating': { title: 'Geschmackssache', question: 'Wie habe ich diesen Film bewertet?', timer: 30, films: Array.from({ length: 8 }, (_, i) => ({
          title: `Testfilm ${i + 1}`, year: 2000 + i, rating: 7, imageId,
          moderation: { ...defaultRatingModeration(), notes: 'Privater Testhinweis' },
        })) },
      } }
      const saved = await owner.request.post(base + '/api/playlists', { data: { name: 'Filmtest', board } })
      expect(saved.ok()).toBe(true)
      const { id } = await saved.json()
      await host.goto(`${base}/host/playlist/${id}?test=1&images=1`, { waitUntil: 'domcontentloaded' })
      await host.getByLabel('Bots', { exact: true }).selectOption('3')
      await button(host, 'Bot-Anzahl anwenden').click()
      const code = (await host.locator('.bar-right .code').innerText()).trim()
      await Promise.all([[phone, 'Mika'], [phone2, 'Lea']].map(async ([client, name]) => {
        const page = client as Page
        await page.goto(`${base}/play/${code}`, { waitUntil: 'domcontentloaded' })
        await page.getByLabel('Your display name').fill(name as string)
        await button(page, 'Join game').click()
      }))
      await expect.poll(() => host.locator('.test-roster li').count()).toBe(5)
      await screen.goto(`${base}/presentation/${code}`, { waitUntil: 'domcontentloaded' })
      await button(host, 'Gameshow starten').click()
      await host.getByLabel('Automatische Antworten').check()
      await host.getByLabel('Antworttempo').selectOption('instant')
      await host.locator('.cell[data-field-id="rating"]').getByRole('button', { name: 'Feld starten' }).click()
      await host.getByText('Private Moderationskarte', { exact: true }).click()
      expect(await host.getByLabel('Private Moderationsnotizen').inputValue()).toBe('Privater Testhinweis')
      await screen.locator('.rating-movie img').waitFor()
      await expect.poll(() => screen.locator('.rating-movie img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
      expect(await screen.getByText('Privater Testhinweis', { exact: false }).count()).toBe(0)
      expect(await phone.getByText('Privater Testhinweis', { exact: false }).count()).toBe(0)

      for (let film = 1; film <= 8; film++) {
        if (film > 1) await button(host, 'Nächster Film').click()
        await screen.getByText(`Film ${film}/8`, { exact: true }).waitFor()
        await button(host, 'Antwortphase starten').click()
        expect(await button(phone, 'Bewertung bestätigen').isEnabled()).toBe(false)
        await button(phone, '3,5 Sterne').click()
        await button(phone, 'Bewertung bestätigen').click()
        if (film === 1) {
          await button(phone, '4,0 Sterne').click()
          await button(phone, 'Bewertung bestätigen').click()
          await phone.getByText(/Abgegeben: 4,0 Sterne/).waitFor()
          await phone.reload({ waitUntil: 'domcontentloaded' })
          await phone.getByLabel('Your display name').fill('Mika')
          await button(phone, 'Join game').click()
          const restored = phone.getByText(/Abgegeben: 4,0 Sterne/)
          const reconnect = button(phone, "It's me, reconnect")
          await reconnect.or(restored).first().waitFor({ timeout: 15000 })
          if (await reconnect.isVisible()) await reconnect.click()
          await restored.waitFor({ timeout: 15000 })
        }
        await button(phone2, '3,5 Sterne').click()
        await button(phone2, 'Bewertung bestätigen').click()
        await expect.poll(() => screen.getByText('Abgegeben', { exact: true }).count()).toBe(5)
        expect(await screen.locator('.rating-reveal').count()).toBe(0)
        if (film === 1) {
          // All players submitted, but the round still waits for the deadline.
          expect(await button(host, 'Antwortphase beenden').isVisible()).toBe(true)
          await button(host, 'Lösung enthüllen').waitFor({ timeout: 35000 })
          await host.reload({ waitUntil: 'domcontentloaded' })
        } else await button(host, 'Antwortphase beenden').click()
        await button(host, 'Lösung enthüllen').click()
        await screen.locator('.rating-reveal').getByText('Lea', { exact: true }).waitFor()
        await phone.getByText(film === 1 ? 'Dein Tipp: 4,0 Sterne · 0,5 Punkte' : 'Dein Tipp: 3,5 Sterne · 1,0 Punkte', { exact: true }).waitFor()
      }
      await screen.getByRole('heading', { name: 'Endstand', exact: true }).waitFor()
      await screen.getByText('7,5 Punkte', { exact: true }).waitFor()
      await button(host, 'Spiel abschließen').click()
      await host.getByRole('button', { name: /Zurück zum Board/ }).click()
      await host.locator('.standings').getByText('750 Punkte', { exact: true }).waitFor()
      await host.locator('.standings').getByText('800 Punkte', { exact: true }).waitFor()
    } finally { await browser.close() }
  }, 145000)
})
