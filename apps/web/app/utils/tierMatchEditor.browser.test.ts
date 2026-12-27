import { chromium } from 'playwright'
import { describe, expect, it } from 'vitest'

// Run only against a local test server with its own SQLite database.
describe.skipIf(process.env.DOOT_TIER_MATCH_EDITOR_E2E !== '1')('TIER MATCH editor', () => {
  it('imports a folder, edits the object list, saves and reopens the private board', async () => {
    const browser = await chromium.launch({ channel: 'msedge' })
    const origin = process.env.DOOT_BOARD_URL ?? 'http://127.0.0.1:3107'
    try {
      const owner = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      await owner.route('https://fonts.googleapis.com/**', route => route.abort())
      const email = `tier-${crypto.randomUUID()}@example.invalid`
      const signup = await owner.request.post(`${origin}/api/auth/sign-up/email`, {
        headers: { Origin: origin }, data: { name: 'Tier editor test', email, password: crypto.randomUUID() },
      })
      expect(signup.ok()).toBe(true)
      const page = await owner.newPage()
      await page.goto(`${origin}/boards/new`, { waitUntil: 'domcontentloaded' })
      const tile = page.locator('.grid-editor .tile').first()
      await tile.click()
      await page.getByLabel('Spielname').fill('Test-Ranking')
      await page.getByLabel('Spieltyp').selectOption('tier-match')
      await page.getByLabel('Tierlist-Ordner importieren').evaluate(element => {
        const input = element as HTMLInputElement
        const files = new DataTransfer()
        const add = (path: string, data: BlobPart) => {
          const file = new File([data], path.split('/').at(-1)!)
          Object.defineProperty(file, 'webkitRelativePath', { value: `test-ranking/${path}` })
          files.items.add(file)
        }
        const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aU1EAAAAASUVORK5CYII='), c => c.charCodeAt(0))
        add('characters.json', JSON.stringify([{ id: 'one', name: 'Objekt Eins', image: 'one.png' }]))
        add('PRIVATE-answer-key.json', '{"one":"A"}')
        add('characters/one.png', png)
        input.files = files.files
        input.dispatchEvent(new Event('change', { bubbles: true }))
      })
      await page.getByText('1 Objekte importiert.', { exact: false }).waitFor()
      await page.getByRole('button', { name: 'Objekt hinzufügen' }).click()
      const newObject = page.locator('.tier-editor details').last()
      await newObject.locator('summary').click()
      await newObject.getByLabel('Name', { exact: true }).fill('Objekt Zwei')
      await newObject.getByLabel('Richtiges Tier').selectOption('D')
      await newObject.getByRole('button', { name: 'Bild aus Mediathek wählen / hochladen' }).click()
      await page.locator('.media-item').filter({ hasText: 'one.png' }).click()
      const oldObject = page.locator('.tier-editor details').first()
      await oldObject.locator('summary').click()
      await oldObject.getByRole('button', { name: 'Objekt entfernen' }).click()
      await page.getByLabel('Punktelimit für dieses Spiel', { exact: true }).fill('500')
      await page.locator('.save-bar').getByRole('button', { name: 'Board speichern' }).click().catch(async cause => {
        const session = await owner.request.get(`${origin}/api/auth/get-session`)
        throw new Error(`Speichern gesperrt. Sitzung: ${session.status()}, Nutzer: ${!!(await session.json())?.user}. Hinweis: ${await page.locator('.board-editor .notice').allTextContents()}`, { cause })
      })
      await page.waitForURL(/\/boards\/pl_/)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await tile.click()
      await expect.poll(() => page.locator('.tier-editor details').count()).toBe(1)
      expect(await page.locator('[data-tier-row="D"] .tier-card').innerText()).toBe('Objekt Zwei')
      expect(await page.getByLabel('Punktelimit für dieses Spiel', { exact: true }).inputValue()).toBe('500')

      await page.getByRole('button', { name: 'Objekt hinzufügen' }).click()
      const missing = page.locator('.tier-editor details').last()
      await missing.locator('summary').click()
      await missing.getByLabel('Name', { exact: true }).fill('Objekt Drei')
      await missing.getByLabel('Richtiges Tier').selectOption('S')
      await page.getByLabel('Bilderordner zuordnen').evaluate(element => {
        const input = element as HTMLInputElement
        const files = new DataTransfer()
        const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aU1EAAAAASUVORK5CYII='), c => c.charCodeAt(0))
        files.items.add(new File([png], 'Objekt_Drei.png', { type: 'image/png' }))
        input.files = files.files
        input.dispatchEvent(new Event('change', { bubbles: true }))
      })
      await page.getByRole('status').filter({ hasText: '1 Bild zugeordnet.' }).waitFor()
      await page.locator('.save-bar').getByRole('button', { name: 'Board speichern' }).click()
      await page.getByRole('status').filter({ hasText: 'Board gespeichert.' }).waitFor()
      await page.reload()
      await tile.click()
      expect(await page.locator('[data-tier-row="D"] .tier-card').innerText()).toBe('Objekt Zwei')
      expect(await page.locator('[data-tier-row="S"] .tier-card').innerText()).toBe('Objekt Drei')
      expect(await page.locator('[data-tier-row="S"] .tier-card img').count()).toBe(1)
    } finally { await browser.close() }
  }, 90000)
})
