import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, type Page } from 'playwright'
import { describe, expect, it } from 'vitest'
import { defaultBoardMapAttack } from '@doot-games/sdk'

const base = process.env.DOOT_BOARD_URL ?? 'http://127.0.0.1:3116'
const shots = process.env.DOOT_MAP_ATTACK_SHOTS ?? '.data/map-attack-screenshots'
const launch = () => chromium.launch({
  channel: 'msedge',
  args: ['--no-proxy-server', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' })
const map = (page: Page) => page.locator('.maplibregl-canvas')
const pins = (page: Page) => page.locator('.map-attack-marker')
async function basemapLoaded(page: Page) {
  await map(page).waitFor()
  await page.locator('.maplibregl-ctrl-attrib a[href*="openstreetmap"]').waitFor({ state: 'attached', timeout: 25000 })
  await page.locator('.map-status[role="status"]').waitFor({ state: 'hidden', timeout: 25000 })
  expect(await page.locator('.map-status[role="alert"]').count()).toBe(0)
}

describe.skipIf(process.env.DOOT_MAP_ATTACK_E2E !== '1')('MAP ATTACK in Nuxt with OpenFreeMap', () => {
  it('renders the phone at four widths and supports real clicks, drags, zoom, swipes and pinch', async () => {
    await mkdir(shots, { recursive: true })
    const browser = await launch()
    try {
      for (const width of [320, 375, 390, 430]) {
        const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true })
        await page.route('**/api/auth/get-session*', route => route.fulfill({ json: null }))
        await page.goto(`${base}/dev/map-attack?mode=find-all`)
        await basemapLoaded(page)
        const box = (await map(page).boundingBox())!
        expect(box.height).toBeGreaterThan(400)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
        await page.screenshot({ path: join(shots, `phone-${width}.png`) })
        if (width !== 390) { await page.close(); continue }

        const center = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
        const cdp = await page.context().newCDPSession(page)
        const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', offsets: number[]) =>
          cdp.send('Input.dispatchTouchEvent', { type, touchPoints: offsets.map((x, id) => ({ x: center.x + x, y: center.y, id })) })
        expect(await button(page, 'Antwort bestätigen').isDisabled()).toBe(true)
        await touch('touchStart', [0])
        await touch('touchMove', [60])
        await touch('touchEnd', [])
        await touch('touchStart', [-20, 20])
        await touch('touchMove', [-45, 45])
        await touch('touchMove', [-65, 65])
        await touch('touchEnd', [])
        expect(await pins(page).count()).toBe(0)
        await page.waitForTimeout(500)
        await page.touchscreen.tap(center.x + 37, center.y + 12)
        await expect.poll(() => pins(page).count()).toBe(1)
        const preZoom = (await pins(page).first().boundingBox())!
        await touch('touchStart', [-20, 20])
        await touch('touchMove', [-45, 45])
        await touch('touchMove', [-65, 65])
        await touch('touchEnd', [])
        await expect.poll(async () => Math.abs((await pins(page).first().boundingBox())!.x - preZoom.x)).toBeGreaterThan(10)
        expect(await pins(page).count()).toBe(1)
        const before = (await pins(page).first().boundingBox())!
        await page.mouse.move(before.x + 19, before.y + 19)
        await page.mouse.down()
        await page.mouse.move(before.x - 50, before.y + 40, { steps: 6 })
        await page.mouse.up()
        await expect.poll(async () => (await pins(page).first().boundingBox())!.x).toBeLessThan(before.x - 30)
        await button(page, 'Rückgängig').click()
        await expect.poll(async () => Math.abs((await pins(page).first().boundingBox())!.x - before.x)).toBeLessThan(4)
        const touchPin = (type: 'touchStart' | 'touchMove' | 'touchEnd', shift: number) => cdp.send('Input.dispatchTouchEvent', {
          type, touchPoints: type === 'touchEnd' ? [] : [{ x: before.x + 19 + shift, y: before.y + 19 }],
        })
        await touchPin('touchStart', 0)
        await touchPin('touchMove', -20)
        await touchPin('touchMove', -55)
        await touchPin('touchEnd', 0)
        await expect.poll(async () => (await pins(page).first().boundingBox())!.x).toBeLessThan(before.x - 20)
        expect(await pins(page).count()).toBe(1)
        await button(page, 'Pin löschen').click()
        expect(await pins(page).count()).toBe(0)
        await button(page, 'Rückgängig').click()
        expect(await pins(page).count()).toBe(1)
        await button(page, 'Zoom in').click()
        await page.mouse.move(center.x, center.y)
        await page.mouse.wheel(0, -180)
        await button(page, 'Startausschnitt').click()
        await button(page, 'Beispiel-Pins setzen').click()
        await button(page, 'Antwort bestätigen').click()
        expect(await page.locator('.pin-count').innerText()).toContain('Bestätigt')
        await page.screenshot({ path: join(shots, 'phone-390-confirmed.png') })
        await button(page, 'Weiter bearbeiten').click()
        expect(await pins(page).count()).toBe(8)
        await page.close()
      }

      const host = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
      await host.route('**/api/auth/get-session*', route => route.fulfill({ json: null }))
      await host.goto(`${base}/dev/map-attack?view=host&mode=find-all`)
      await basemapLoaded(host)
      expect(await pins(host).count()).toBe(0)
      await host.screenshot({ path: join(shots, 'host-1920-input.png') })
      await button(host, 'Eingabe beenden').click()
      await button(host, 'Auflösung starten').click()
      await basemapLoaded(host)
      expect(await pins(host).count()).toBe(8)
      await button(host, /Lea.*Punkte/).click()
      await expect.poll(() => pins(host).count()).toBe(16)
      expect(await host.getByText('Nicht gefunden', { exact: true }).count()).toBe(1)
      await host.screenshot({ path: join(shots, 'host-1920-find-all.png') })
      await host.getByLabel('Variante').selectOption('pinpoint')
      await basemapLoaded(host)
      await expect.poll(() => pins(host).count()).toBe(3)
      await host.screenshot({ path: join(shots, 'host-1920-pinpoint.png') })
      await host.route('https://tiles.openfreemap.org/**', route => route.abort())
      await host.reload()
      await host.getByRole('alert').filter({ hasText: 'Karte konnte nicht vollständig geladen werden' }).waitFor()
      expect(await button(host, 'Erneut laden').isVisible()).toBe(true)
    } finally { await browser.close() }
  }, 140_000)

  it('saves and reopens the editor, then plays against five bots and a manual phone on the live relay', async () => {
    const browser = await launch()
    try {
      const owner = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
      const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
      const signup = await owner.request.post(base + '/api/auth/sign-up/email', {
        headers: { Origin: base }, data: { name: 'MAP ATTACK Test', email: crypto.randomUUID() + '@example.invalid', password: crypto.randomUUID() },
      })
      expect(signup.ok()).toBe(true)
      const mapConfig = {
        ...defaultBoardMapAttack(), title: 'Nürnberg auf der Karte', prompt: 'Markiere den gesuchten Punkt.',
        start: { lng: 11.077, lat: 49.454, zoom: 13 }, fullDistance: 500, zeroDistance: 1000, timer: 90,
        solution: [{ lng: 11.077, lat: 49.454, name: 'Nur-im-Reveal' }],
      }
      const cell = { id: 'map', label: 'Karte', value: 500, target: { kind: 'builtin', game: 'map-attack', 'map-attack': mapConfig } }
      const many = { ...cell, id: 'multiple', label: 'Mehrere', target: { ...cell.target, 'map-attack': {
        ...mapConfig, mode: 'find-all', timer: 8, solution: [...mapConfig.solution, { lng: 11.08, lat: 49.454, name: 'Zweiter Ort' }],
      } } }
      const board = { version: 1, title: 'MAP ATTACK Browsertest', categories: [{ id: 'one', name: 'Karte', cells: [cell, many] }] }
      const response = await owner.request.post(base + '/api/playlists', { data: { name: board.title, board } })
      expect(response.ok()).toBe(true)
      const { id } = await response.json()
      expect((await mobile.request.get(`${base}/api/playlists/${id}`)).status()).toBe(404)
      const editor = await owner.newPage()
      await editor.goto(`${base}/boards/${id}`)
      const edit = () => editor.locator('button[data-field-id="multiple"]').click()
      await edit()
      await basemapLoaded(editor)
      expect(await pins(editor).count()).toBe(2)
      await editor.getByLabel('Trefferradius (m)').fill('250')
      await button(editor, 'Board speichern').last().click()
      await editor.getByRole('status').filter({ hasText: 'Board gespeichert.' }).waitFor()
      await editor.reload()
      await edit()
      expect(await editor.getByLabel('Trefferradius (m)').inputValue()).toBe('250')
      expect(await editor.getByLabel('Name (optional)').last().inputValue()).toBe('Zweiter Ort')
      await editor.close()

      const host = await owner.newPage()
      await host.goto(`${base}/host/playlist/${id}?test=1`)
      const room = (await host.locator('.bar-right .code').innerText()).trim()
      await button(host, 'Bot-Anzahl anwenden').click()
      await host.getByLabel('Antworttempo').selectOption('instant')
      const phone = await mobile.newPage()
      const received: string[] = []
      phone.on('websocket', socket => socket.on('framereceived', ({ payload }) => received.push(payload.toString())))
      await phone.goto(`${base}/play/${room}`)
      await phone.getByLabel('Your display name').fill('Mensch')
      await button(phone, 'Join game').click()
      await expect.poll(() => host.locator('.test-roster li').count(), { timeout: 30000 }).toBe(6)
      await button(host, 'Gameshow starten').click()
      const start = (id: string) => host.locator(`.cell[data-field-id="${id}"]`).getByRole('button', { name: 'Feld starten' }).click()
      await start('map')
      await basemapLoaded(phone)
      await button(host, /MAP ATTACK starten/).click()
      await host.locator('.progress li').filter({ hasText: /Bot 05.*1\/1.*bestätigt/ }).waitFor()
      expect(await pins(host).count()).toBe(0)
      expect(received.join('')).not.toContain('Nur-im-Reveal')
      const box = (await map(phone).boundingBox())!
      await phone.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
      await button(phone, 'Antwort bestätigen').click()
      await host.locator('.progress li').filter({ hasText: /Mensch.*1\/1.*bestätigt/ }).waitFor()
      await mkdir(shots, { recursive: true })
      await phone.screenshot({ path: join(shots, 'phone-390-live.png') })
      await phone.reload()
      await button(phone, 'Join game').click()
      const reconnect = button(phone, "It's me, reconnect")
      await reconnect.or(button(phone, 'Weiter bearbeiten')).first().waitFor()
      if (await reconnect.isVisible()) await reconnect.click()
      await button(phone, 'Weiter bearbeiten').click()
      expect(await pins(phone).count()).toBe(1)
      await button(host, 'Eingabe beenden').click()
      expect(await pins(host).count()).toBe(0)
      await button(host, 'Auflösung starten').click()
      await expect.poll(() => pins(host).count()).toBe(7)
      await host.getByRole('button', { name: /Mensch.*500 Punkte/ }).waitFor()
      await basemapLoaded(host)
      expect((await map(host).boundingBox())!.width).toBeGreaterThan(1100)
      await host.locator('.test-menu > summary').click()
      await host.screenshot({ path: join(shots, 'host-1920-live.png') })
      await button(host, 'Runde abschließen · zum Board').click()
      await phone.locator('.mobile-tile[data-field-id="map"].done').waitFor()
      const humanScore = host.locator('.standings li').filter({ hasText: 'Mensch' }).getByText('500 Punkte', { exact: true })
      await humanScore.waitFor()

      await start('multiple')
      await button(host, 'MAP ATTACK abbrechen · ohne Punkte zurück').click()
      expect(await host.locator('.cell[data-field-id="multiple"].done').count()).toBe(0)
      await start('multiple')
      await button(host, /MAP ATTACK starten/).click()
      await host.locator('.progress li').filter({ hasText: /Bot 05.*2\/2.*bestätigt/ }).waitFor()
      await button(host, 'Auflösung starten').waitFor({ timeout: 15000 })
      await button(host, 'Auflösung starten').click()
      await host.getByRole('button', { name: /Mensch.*0 Punkte/ }).waitFor()
      await button(host, 'Runde abschließen · zum Board').click()
      await phone.locator('.mobile-tile[data-field-id="multiple"].done').waitFor()
      await host.reload()
      await host.locator('.cell[data-field-id="map"].done').waitFor()
      await host.locator('.cell[data-field-id="multiple"].done').waitFor()
      await humanScore.waitFor()
    } finally { await browser.close() }
  }, 150_000)
})
