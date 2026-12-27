import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, type Page } from 'playwright'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { defaultBoardBrains, defaultBoardMapAttack } from '@doot-games/sdk'

const base = process.env.DOOT_BOARD_URL ?? 'http://127.0.0.1:3117'
const shots = '.data/birthday-avatar-screenshots'
const launch = () => chromium.launch({
  channel: 'msedge',
  args: ['--no-proxy-server', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' })
const fighter = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}(?:$|, vergeben)`) })
const canvas = (page: Page) => page.locator('.maplibregl-canvas')
async function loadedMap(page: Page) {
  await canvas(page).waitFor()
  await page.locator('.maplibregl-ctrl-attrib a[href*="openstreetmap"]').waitFor({ state: 'attached' })
  await page.locator('.map-status[role="status"]').waitFor({ state: 'hidden' })
  expect(await page.locator('.map-status[role="alert"]').count()).toBe(0)
}
async function joinRoom(page: Page, name?: string) {
  if (name) await page.getByLabel('Your display name').fill(name)
  await button(page, 'Join game').click()
  const reconnect = button(page, "It's me, reconnect")
  await reconnect.or(page.locator('.fighter-picker, .phone-lobby, .birthday-board')).first().waitFor()
  if (await reconnect.isVisible()) await reconnect.click()
}

describe.skipIf(process.env.DOOT_AVATARS_E2E !== '1')('Birthday avatar browser coverage', () => {
  it('renders selection, occupied portraits, duel and results on desktop and phones', async () => {
    await mkdir(shots, { recursive: true })
    const browser = await launch()
    try {
      for (const width of [320, 390, 1920]) {
        const page = await browser.newPage({ viewport: { width, height: width > 1000 ? 1080 : 844 }, isMobile: width < 1000, hasTouch: width < 1000 })
        await page.route('**/api/auth/get-session*', route => route.fulfill({ json: null }))
        await page.goto(`${base}/dev/avatars`)
        await page.getByRole('heading', { name: 'CHOOSE YOUR FIGHTER' }).waitFor()
        expect(await page.locator('.fighter-tile:disabled').count()).toBe(2)
        const portrait = page.locator('.fighter-tile img').first()
        await expect.poll(() => portrait.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
        await fighter(page, 'Scout').click()
        await button(page, 'Charakter bestätigen').click()
        expect(await page.locator('.duel img').count()).toBe(2)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
        await page.screenshot({ path: join(shots, `avatars-${width}.png`), fullPage: true })
        await page.close()
      }
      const map = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
      await map.route('**/api/auth/get-session*', route => route.fulfill({ json: null }))
      await map.goto(`${base}/dev/map-attack?view=host&phase=reveal`)
      await loadedMap(map)
      await map.locator('.map-result-badge img').first().waitFor({ state: 'visible' })
      await map.screenshot({ path: join(shots, 'map-pinpoint-avatar-labels.png') })
      await map.getByLabel('Variante').selectOption('find-all')
      await button(map, /Lea.*Punkte/).click()
      await loadedMap(map)
      await map.locator('.map-result-badge img').waitFor({ state: 'visible' })
      await map.screenshot({ path: join(shots, 'map-find-all-avatar-label.png') })
    } finally { await browser.close() }
  }, 110_000)

  it('uploads and reopens characters, arbitrates a live race, keeps identity through two games and releases bot characters', async () => {
    const browser = await launch()
    try {
      const owner = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
      const mobile = () => browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
      const signup = await owner.request.post(base + '/api/auth/sign-up/email', {
        headers: { Origin: base }, data: { name: 'Avatar-Testhost', email: crypto.randomUUID() + '@example.invalid', password: crypto.randomUUID() },
      })
      expect(signup.ok()).toBe(true)
      const start = { lng: 10.45, lat: 51.15, zoom: 10 }
      const mapConfig = {
        ...defaultBoardMapAttack(), title: 'Deutschland auf der Karte', prompt: 'Markiere den gesuchten Punkt.',
        start, timer: 90, fullDistance: 500, zeroDistance: 1200, solution: [{ lng: start.lng, lat: start.lat }],
        bounds: { west: 10.1, east: 10.8, south: 50.85, north: 51.55 },
      }
      const board = { version: 1, title: 'Avatar-Browsertest', categories: [{ id: 'one', name: 'Runden', cells: [
        { id: 'map', label: 'Karte', value: 500, target: { kind: 'builtin', game: 'map-attack', 'map-attack': mapConfig } },
        { id: 'quiz', label: 'Quiz', value: 100, target: { kind: 'builtin', game: 'brains', brains: defaultBoardBrains() } },
      ] }] }
      const created = await owner.request.post(base + '/api/playlists', { data: { name: board.title, board } })
      expect(created.ok()).toBe(true)
      const { id } = await created.json()

      const editor = await owner.newPage()
      await editor.goto(`${base}/boards/${id}`)
      await editor.getByText('Spielercharaktere · 0', { exact: true }).click()
      const files = await Promise.all([
        ['Pilot', 'png', '#a88550'], ['Pulse', 'jpeg', '#726bd0'], ['Scout', 'webp', '#317991'],
        ['Byte', 'png', '#288167'], ['Comet', 'webp', '#b57fb7'],
      ].map(async ([name, format, background]) => ({
        name: `${name}.${format}`, mimeType: `image/${format}`,
        buffer: await sharp({ create: { width: 40, height: 40, channels: 3, background: background! } })
          .toFormat(format as 'png' | 'jpeg' | 'webp').toBuffer(),
      })))
      await editor.getByLabel('Charakterbilder hochladen').setInputFiles(files)
      await editor.getByRole('status').filter({ hasText: '5 hinzugefügt' }).waitFor()
      const names = editor.getByLabel('Charaktername', { exact: true })
      expect(await names.nth(2).inputValue()).toBe('Scout')
      await names.nth(2).fill('Fuchs')
      await button(editor, 'Byte nach vorn').click()
      await button(editor, 'Charakter aus Mediathek hinzufügen').click()
      await editor.getByRole('dialog', { name: 'Meine Mediathek' }).getByRole('button', { name: /Comet.webp/ }).click()
      expect(await names.count()).toBe(5)
      const pilotCard = editor.locator('.character-grid > li').first()
      await pilotCard.getByRole('button', { name: 'Charakterbild austauschen' }).click()
      await editor.getByRole('dialog', { name: 'Meine Mediathek' }).getByRole('button', { name: /Fuchs|Scout.webp/ }).click()
      await editor.locator('button[data-field-id="map"]').click()
      await loadedMap(editor)
      await button(editor, 'Deutschland').click()
      await button(editor, 'Aktuellen Kartenausschnitt als Startansicht übernehmen').click()
      expect(Number(await editor.getByLabel('Startzoom').inputValue())).toBeCloseTo(4.3, 5)
      await button(editor, 'Board speichern').last().click()
      await editor.getByRole('status').filter({ hasText: 'Board gespeichert.' }).waitFor()
      await editor.reload()
      await editor.getByText('Spielercharaktere · 5', { exact: true }).click()
      expect(await Promise.all((await editor.getByLabel('Charaktername', { exact: true }).all()).map(field => field.inputValue())))
        .toEqual(['Pilot', 'Pulse', 'Byte', 'Fuchs', 'Comet'])
      await editor.close()

      const host = await owner.newPage()
      await host.goto(`${base}/host/playlist/${id}`)
      const room = (await host.locator('.bar-right .code').innerText()).trim()
      const phones = await Promise.all((await Promise.all([mobile(), mobile()])).map(context => context.newPage()))
      await Promise.all(phones.map(async (phone, i) => {
        await phone.goto(`${base}/play/${room}`)
        await joinRoom(phone, i === 0 ? 'Alex' : 'Kim')
        await fighter(phone, 'Pilot').click()
        await expect.poll(() => button(phone, 'Charakter bestätigen').isEnabled()).toBe(true)
      }))
      await Promise.all(phones.map(phone => button(phone, 'Charakter bestätigen').evaluate(el => (el as HTMLButtonElement).click())))
      await expect.poll(async () => (await Promise.all(phones.map(phone => button(phone, 'Charakter wechseln').count()))).reduce((a, b) => a + b)).toBe(1)
      const [first, second] = await button(phones[0]!, 'Charakter wechseln').isVisible() ? phones : [...phones].reverse()
      await expect.poll(() => fighter(second!, 'Pilot').isDisabled()).toBe(true)
      await button(first!, 'Charakter wechseln').click()
      await fighter(first!, 'Comet').click()
      await button(first!, 'Charakter bestätigen').click()
      await expect.poll(() => fighter(second!, 'Pilot').isEnabled()).toBe(true)
      await fighter(second!, 'Pilot').click()
      await button(second!, 'Charakter bestätigen').click()
      await button(second!, 'Charakter wechseln').waitFor()
      await second!.reload()
      await joinRoom(second!)
      await second!.locator('.phone-top').getByText('Pilot', { exact: true }).waitFor()
      await host.reload()
      await host.locator('.lobby-people').getByText('Pilot', { exact: true }).waitFor()
      await host.locator('.lobby-people').getByText('Comet', { exact: true }).waitFor()

      const field = (fieldId: string) => host.locator(`.cell[data-field-id="${fieldId}"]`).getByRole('button', { name: 'Feld starten' })
      expect(await field('map').count()).toBe(0)
      await button(host, 'Gameshow starten').click()
      await field('map').click()
      await Promise.all([host, ...phones].map(loadedMap))
      await mkdir(shots, { recursive: true })
      await host.screenshot({ path: join(shots, 'map-germany-host.png') })
      await second!.screenshot({ path: join(shots, 'map-germany-phone.png') })
      expect(await host.locator('.progress .birthday-portrait').count()).toBe(0)
      await button(host, /MAP ATTACK starten/).click()
      await expect.poll(() => host.locator('.progress .birthday-portrait img').count()).toBe(2)
      for (const phone of phones) {
        await button(phone, 'Zoom in').click()
        await button(phone, 'Startausschnitt').click()
        await canvas(phone).press('Enter')
        await button(phone, 'Antwort bestätigen').click()
      }
      for (const name of ['Alex', 'Kim']) {
        await host.locator('.progress li').filter({ hasText: new RegExp(`${name}.*1/1.*bestätigt`) }).waitFor()
      }
      await button(host, 'Eingabe beenden').click()
      await button(host, 'Auflösung starten').click()
      await host.locator('.ranking-row').filter({ hasText: /Alex.*500 Punkte/ }).waitFor()
      await host.locator('.ranking-row').filter({ hasText: /Kim.*500 Punkte/ }).waitFor()
      await host.locator('.map-result-badge img').first().waitFor()
      await loadedMap(host)
      await host.screenshot({ path: join(shots, 'map-avatar-live.png') })
      await button(host, 'Runde abschließen · zum Board').click()
      await field('quiz').click()
      const phone = phones[0]!
      await phone.locator('.opt').nth(1).click()
      await button(phone, 'Lock it in').click()
      await button(host, 'Lock voting').click()
      await button(host, 'Reveal').click()
      await host.locator('.answer-body img').first().waitFor()
      await button(host, 'Final results').click()
      await button(host, /Zurück zum Board/).click()
      await host.locator('.standings li').filter({ hasText: /Alex.*600 Punkte/ }).waitFor()
      expect(await button(phone, 'Charakter wechseln').count()).toBe(0)
      await host.getByText('Charakterzuordnung korrigieren', { exact: true }).click()
      await host.getByLabel('Alex', { exact: true }).selectOption({ label: 'Fuchs' })
      await phone.locator('.phone-top').getByText('Fuchs', { exact: true }).waitFor()

      const testHost = await owner.newPage()
      await testHost.goto(`${base}/host/playlist/${id}?test=1&images=1`)
      const testCode = (await testHost.locator('.bar-right .code').innerText()).trim()
      expect(testCode).not.toBe(room)
      await testHost.getByLabel('Bots', { exact: true }).selectOption('3')
      await button(testHost, 'Bot-Anzahl anwenden').click()
      await expect.poll(() => testHost.locator('.test-roster img').count(), { timeout: 20000, message: 'Drei Bots mit Charakterbildern' }).toBe(3)
      const remote = await (await mobile()).newPage()
      await remote.goto(`${base}/play/${testCode}`)
      await joinRoom(remote, 'Manuell')
      await expect.poll(() => remote.locator('.fighter-tile.taken').count(), { timeout: 15000, message: 'Drei vergebene Charaktere am Smartphone' }).toBe(3)
      await fighter(remote, 'Comet').click()
      await button(remote, 'Charakter bestätigen').click()
      await button(remote, 'Charakter wechseln').waitFor()
      await testHost.getByLabel('Bots', { exact: true }).selectOption('7')
      await button(testHost, 'Bot-Anzahl anwenden').click()
      await expect.poll(() => testHost.locator('.test-roster li').count(), { timeout: 20000, message: 'Sieben Bots und der manuelle Spieler' }).toBe(8)
      await expect.poll(() => testHost.locator('.test-roster .birthday-portrait img').count(), { timeout: 15000, message: 'Alle fünf Charakterbilder vergeben' }).toBe(5)
      expect(await testHost.locator('.test-roster .birthday-portrait .ava').count()).toBe(3)
      await button(testHost, 'Alle Bots entfernen').click()
      await button(remote, 'Charakter wechseln').click()
      await expect.poll(() => remote.locator('.fighter-tile.taken').count(), { timeout: 15000, message: 'Bot-Charaktere am Smartphone wieder frei' }).toBe(0)
    } finally { await browser.close() }
  }, 180_000)
})
