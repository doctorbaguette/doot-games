import { describe, expect, it } from 'vitest'
import { chromium } from 'playwright'

describe.skipIf(process.env.DOOT_SAVED_BOARD_E2E !== '1')('board editor navigation', () => {
  it('selects fields, keeps edits while switching and saves them', async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true })
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const origin = process.env.DOOT_BOARD_URL ?? 'http://127.0.0.1:3107'
    try {
      const response = await context.request.post(`${origin}/api/auth/sign-up/email`, { headers: { Origin: origin }, data: { name: 'Editor Test', email: `editor-${crypto.randomUUID()}@example.invalid`, password: `Test-${crypto.randomUUID()}` } })
      expect(response.ok(), `Anmeldung für den Browsertest: ${response.status()}`).toBe(true)
      const page = await context.newPage()
      await page.goto(`${origin}/boards/new`)
      await page.locator('.grid-editor').waitFor()
      expect(await page.locator('.tile').count()).toBe(16)
      await page.locator('.tile').first().click()
      await page.getByLabel('Spielname').fill('Testfrage')
      expect(await page.locator('.tile').first().getAttribute('aria-pressed')).toBe('true')
      await page.getByLabel('Position auf dem Board').selectOption('1')
      await page.getByRole('button', { name: 'Zurück zum Board' }).click()
      expect(await page.locator('.tile').nth(1).innerText()).toContain('Testfrage')
      expect(await page.locator('.tile').first().innerText()).toContain('Leeres Feld')
      await page.locator('.save-bar').getByRole('button', { name: 'Board speichern' }).click()
      await page.waitForURL(/\/boards\/pl_/)
      await page.locator('.tile').nth(1).click()
      expect(await page.getByLabel('Spielname').inputValue()).toBe('Testfrage')
    } finally { await context.close(); await browser.close() }
  }, 45_000)
})
