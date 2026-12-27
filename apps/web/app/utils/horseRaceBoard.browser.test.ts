import { chromium, type Page } from 'playwright'
import { createDefaultBoard, defaultBoardBrains } from '@doot-games/sdk'
import { describe, expect, it } from 'vitest'

import { simulatedClaspRelay } from './simulatedClaspRelay.fixture'

describe.skipIf(process.env.DOOT_HORSE_BOARD_E2E !== '1')('Pferderennen on the live Birthday board', () => {
  it('plays three races with a human, bots and a separate spectator, then credits the board', async () => {
    const base = process.env.DOOT_BOARD_URL ?? 'http://localhost:3119'
    const browser = await chromium.launch({ channel: 'msedge', args: ['--no-proxy-server'] })
    const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
    try {
      const owner = await browser.newContext()
      const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } })
      const projector = await browser.newContext()
      const routeRelay = simulatedClaspRelay()
      await Promise.all([owner, mobile, projector].map(routeRelay))
      const phone = await mobile.newPage()
      const spectator = await projector.newPage()
      const signup = await owner.request.post(base + '/api/auth/sign-up/email', {
        headers: { Origin: base }, data: { name: 'Rennregie', email: crypto.randomUUID() + '@example.invalid', password: crypto.randomUUID() },
      })
      expect(signup.ok()).toBe(true)
      const board = createDefaultBoard()
      board.slots[0] = { id: 'quiz', label: 'Startkapital', value: 100, target: { kind: 'builtin', game: 'brains', brains: { ...defaultBoardBrains(), correct: 0 } } }
      board.slots[1] = { id: 'horse', label: 'Pferderennen', value: 999, target: { kind: 'builtin', game: 'horse-race', 'horse-race': { partyEnabled: true } } }
      const saved = await owner.request.post(base + '/api/playlists', { data: { name: 'Renntest', board } })
      expect(saved.ok()).toBe(true)
      const { id } = await saved.json()
      const host = await owner.newPage()
      await host.goto(`${base}/host/playlist/${id}?test=1`, { waitUntil: 'domcontentloaded' })
      const code = (await host.locator('.bar-right .code').innerText()).trim()
      await button(host, 'Bot-Anzahl anwenden').click({ timeout: 15000 })
      await phone.goto(`${base}/play/${code}`, { waitUntil: 'domcontentloaded' })
      await phone.getByLabel('Your display name').fill('Mika')
      await button(phone, 'Join game').click()
      await expect.poll(() => host.locator('.test-roster li').count(), { timeout: 20000 }).toBe(6)
      await spectator.goto(`${base}/presentation/${code}`, { waitUntil: 'domcontentloaded' })
      await button(host, 'Gameshow starten').click()
      const start = (field: string) => host.locator(`.cell[data-field-id="${field}"]`).getByRole('button', { name: 'Feld starten' }).click()
      const done = async () => {
        await button(host, 'Final results').click()
        await host.getByRole('button', { name: /Zurück zum Board/ }).click()
      }
      await host.getByLabel('Automatische Antworten').check()
      await host.getByLabel('Antworttempo').selectOption('instant')
      await start('quiz')
      await phone.locator('.opt').first().click()
      await button(phone, 'Lock it in').click()
      const reveal = button(host, 'Reveal')
      await reveal.or(button(host, 'Final results')).first().waitFor()
      if (await reveal.isVisible()) await reveal.click()
      await done()
      await start('horse')
      await button(host, 'Wettphase öffnen').click()
      for (let race = 1; race <= 3; race++) {
        if (race > 1) await button(host, 'Nächstes Rennen starten').click()
        const stake = race === 2 ? 0 : 100
        await phone.getByLabel('Ass für die Punktewette').selectOption('pik')
        await phone.getByLabel('Punkteeinsatz').fill(String(stake))
        await button(phone, 'Punktewette bestätigen').click()
        await host.getByText('6 von 6 Punktewetten bestätigt').waitFor({ timeout: 15000 })
        await button(host, 'Wetten schließen').click()
        await phone.getByText('Das Rennen findet am Tisch statt. Du kannst dein Handy weglegen.').waitFor()
        await spectator.locator('.horse-lane').filter({ hasText: 'Pik' }).getByText('Mika').waitFor()
        await host.getByLabel('Gewinner-Ass').selectOption('pik')
        await button(host, 'Ergebnis enthüllen').click()
        await button(host, 'Punkte verbindlich verrechnen').click()
      }
      await phone.getByText('Gesamt: 400 Punkte', { exact: true }).waitFor()
      await button(host, 'Pferderennen abschließen').click()
      await done()
      await host.locator('.standings').getByText('400 Punkte', { exact: true }).waitFor()
      expect(await host.locator('.cell.done').count()).toBe(2)
    } finally { await browser.close() }
  }, 110000)
})
