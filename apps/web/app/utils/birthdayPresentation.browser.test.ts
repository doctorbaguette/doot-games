import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, type BrowserContext, type Page } from 'playwright'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { createDefaultBoard, defaultBoardBrains, defaultBoardDraw, defaultBoardMapAttack, defaultPhotoRoyale, type BoardCell } from '@doot-games/sdk'
import { legacyBirthdayBoard } from './legacyBirthdayBoard.fixture'

const base = process.env.DOOT_BOARD_URL ?? 'http://127.0.0.1:3117'
const shots = '.data/birthday-presentation-screenshots'
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' })
const launch = () => chromium.launch({
  channel: 'msedge',
  args: ['--no-proxy-server', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
async function signUp(owner: BrowserContext) {
  const response = await owner.request.post(base + '/api/auth/sign-up/email', {
    headers: { Origin: base }, data: { name: 'Gameshow-Testhost', email: crypto.randomUUID() + '@example.invalid', password: crypto.randomUUID() },
  })
  expect(response.ok()).toBe(true)
}
async function screenshot(page: Page, name: string) {
  await mkdir(shots, { recursive: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: join(shots, name + '.png'), fullPage: name.startsWith('phone-') })
}

describe.skipIf(process.env.DOOT_PRESENTATION_E2E !== '1')('Birthday 4×4 editor and presentation', () => {
  it('creates a new grid, reorders games and copies a selection of legacy games and media', async () => {
    const browser = await launch()
    try {
      const owner = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
      await signUp(owner)
      const editor = await owner.newPage()
      await editor.goto(base + '/boards/new', { waitUntil: 'domcontentloaded' })
      await editor.getByLabel('Gameshow-Name').fill('Meine 4×4 Gameshow')
      const slots = editor.locator('.grid-editor .tile')
      expect(await slots.count()).toBe(16)
      expect(await editor.locator('.grid-editor .empty').count()).toBe(16)
      await slots.nth(15).click()
      await editor.getByLabel('Spielname').fill('Eine sehr späte Quizfrage')
      await editor.getByLabel('Punktelimit für dieses Spiel').fill('725')
      await editor.getByLabel('Richtige Antwort').selectOption('2')
      await editor.getByLabel('Position auf dem Board').selectOption('0')
      await button(editor, 'Zurück zum Board').click()
      await slots.nth(4).click()
      await editor.getByLabel('Spielname').fill('Eine zweite Quizfrage')
      await button(editor, 'Zurück zum Board').click()
      await slots.nth(4).dragTo(slots.nth(13))
      await button(editor, 'Board speichern').click()
      await editor.waitForURL(/\/boards\/pl_/)
      const newId = new URL(editor.url()).pathname.split('/').at(-1)
      const record = await (await owner.request.get(base + '/api/playlists/' + newId)).json()
      expect(record.board.slots[0]).toMatchObject({ label: 'Eine sehr späte Quizfrage', value: 725, target: { brains: { correct: 2 } } })
      expect(record.board.slots[13]).toMatchObject({ label: 'Eine zweite Quizfrage' })
      expect(record.board.slots.filter(Boolean)).toHaveLength(2)
      expect(record.board.slots).toHaveLength(16)
      await screenshot(editor, 'editor-4x4')

      const png = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#7fa3cc' } }).png().toBuffer()
      const upload = await owner.request.post(base + '/api/media', { headers: { 'content-type': 'image/png' }, data: png })
      expect(upload.ok()).toBe(true)
      const { id: imageId } = await upload.json()
      const old = legacyBirthdayBoard()
      old.characters = [{ id: 'legacy-character', name: 'Robin', imageId }]
      const quiz = old.categories[0]!.cells[0]!
      quiz.label = 'Mit Bild, Erklärung und 750 Punkten'
      quiz.value = 750
      quiz.target.brains = { ...defaultBoardBrains(), imageId, explanation: 'Geheime Quizauflösung' }
      const legacySave = await owner.request.post(base + '/api/playlists', { data: { name: old.title, board: old } })
      expect(legacySave.ok()).toBe(true)
      const { id: legacyId } = await legacySave.json()
      await editor.goto(base + '/boards/' + legacyId, { waitUntil: 'domcontentloaded' })
      await editor.getByText('Spiele in neues 4×4-Board übernehmen', { exact: true }).click()
      const choices = editor.locator('.import-list input')
      expect(await choices.count()).toBe(30)
      await choices.last().check()
      await choices.first().check()
      await button(editor, '4×4-Kopie vorbereiten (2/16)').click()
      expect(await slots.nth(1).innerText()).toContain(quiz.label)
      await button(editor, 'Board speichern').click()
      await editor.waitForURL(url => !url.pathname.endsWith(legacyId) && url.pathname.includes('/pl_'))
      const copiedId = new URL(editor.url()).pathname.split('/').at(-1)
      const copy = await (await owner.request.get(base + '/api/playlists/' + copiedId)).json()
      expect(copy.board.slots[1]).toEqual(quiz)
      expect(copy.board.characters).toEqual(old.characters)
      expect((await (await owner.request.get(base + '/api/playlists/' + legacyId)).json()).board).toEqual(old)
    } finally { await browser.close() }
  }, 110_000)

  it('shares all six games with a passive desktop, seven bots and a manual player', async () => {
    const browser = await launch()
    try {
      const viewport = { width: 1920, height: 1080 }
      const owner = await browser.newContext({ viewport })
      const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
      await Promise.all([owner, mobile].map(context => context.route('https://fonts.googleapis.com/**', route => route.abort())))
      await signUp(owner)
      const png = await sharp({ create: { width: 40, height: 48, channels: 3, background: '#7fa3cc' } }).png().toBuffer()
      const upload = await owner.request.post(base + '/api/media', { headers: { 'content-type': 'image/png' }, data: png })
      expect(upload.ok()).toBe(true)
      const { id: imageId } = await upload.json()
      const board = createDefaultBoard()
      board.title = 'Bühne und Regie'
      board.characters = [{ id: 'mensch', name: 'Pilot', imageId }]
      const field = (id: string, label: string, target: Omit<BoardCell['target'], 'kind'>): BoardCell => ({
        id, label, value: 800, target: { kind: 'builtin', ...target },
      })
      board.slots[15] = field('quiz', 'Quiz im letzten Feld', { game: 'brains', brains: { ...defaultBoardBrains(), timer: 65, explanation: 'Geheime Quizauflösung' } })
      board.slots[7] = field('draw', 'Stifte raus', { game: 'draw', draw: defaultBoardDraw() })
      board.slots[4] = field('tier', 'Von S bis F', { game: 'tier-match', 'tier-match': { title: 'TIER MATCH', prompt: 'Wohin gehört das Objekt?', description: '', objects: [{ id: 'tier-obj', name: 'Tierobjekt', imageId, tier: 'S' }], timer: 65 } })
      board.slots[1] = field('map', 'Der geheime Ort', { game: 'map-attack', 'map-attack': {
        ...defaultBoardMapAttack(), prompt: 'Finde den Ort auf der Karte.', timer: 65,
        start: { lat: 49.45, lng: 11.08, zoom: 9 }, solution: [{ lat: 49.45, lng: 11.08, name: 'Private Zielmarke' }],
      } })
      board.slots[8] = field('versus', 'Das große Duell', { game: 'versus' })
      board.slots[2] = field('photo', 'Das Fotoalbum', { game: 'photo-royale', 'photo-royale': { ...defaultPhotoRoyale(), hostWeight: 20, uploadSeconds: 100, voteSeconds: 30 } })
      const save = await owner.request.post(base + '/api/playlists', { data: { name: board.title, board } })
      expect(save.ok()).toBe(true)
      const { id } = await save.json()
      const host = await owner.newPage()
      await host.goto(`${base}/host/playlist/${id}?test=1&images=1`, { waitUntil: 'domcontentloaded' })
      await button(host, 'Präsentation öffnen').waitFor()
      const code = (await host.locator('.bar-right .code').innerText()).trim()
      const open = async () => {
        const popup = owner.waitForEvent('page')
        await button(host, 'Präsentation öffnen').click()
        const page = await popup
        await page.setViewportSize(viewport)
        await page.waitForURL(`${base}/presentation/${code}`)
        return page
      }
      let stage = await open()
      const phone = await mobile.newPage()
      await stage.getByRole('img', { name: 'QR code, scan to join the room' }).waitFor()
      const joinPath = await stage.getByRole('link', { name: 'Mitspielen per QR-Code' }).getAttribute('href')
      expect(joinPath).toBe(`${base}/play/${code}`)
      await phone.goto(joinPath!, { waitUntil: 'domcontentloaded' })
      await phone.getByLabel('Your display name').fill('Mensch')
      await button(phone, 'Join game').click()
      await phone.getByRole('button', { name: 'Pilot', exact: true }).click()
      await button(phone, 'Charakter bestätigen').click()
      await host.getByLabel('Bots', { exact: true }).selectOption('7')
      await button(host, 'Bot-Anzahl anwenden').click()
      await host.getByLabel('Antworttempo').selectOption('instant')
      await expect.poll(() => stage.locator('.lobby-people li').count(), { timeout: 35000 }).toBe(8)
      expect(await stage.locator('.lobby-people .identity-name').filter({ hasText: 'Mensch' }).count()).toBe(1)
      await stage.locator('.lobby-people img').waitFor()
      expect(await stage.locator('.games-grid').count()).toBe(0)
      expect(await phone.locator('.birthday-board').count()).toBe(0)
      await button(host, 'Gameshow starten').click()
      await stage.locator('.games-grid').waitFor()
      expect(await stage.locator('.games-grid > *').count()).toBe(16)
      expect(await stage.locator('.field-value, .test-menu, .stage-controlbar').count()).toBe(0)
      await screenshot(stage, 'presentation-board-1920x1080')
      await screenshot(phone, 'phone-board-390x844')
      await screenshot(host, 'host-control-1920x1080')

      const start = (fieldId: string) => host.locator(`.games-grid [data-field-id="${fieldId}"]`).getByRole('button', { name: 'Feld starten' }).click()
      const back = async (count: number) => {
        await button(host, /Zurück zum Board/).click()
        await host.locator('.games-grid').waitFor()
        await stage.locator('.games-grid').waitFor().catch(async cause => {
          throw new Error(`Board was not restored after field ${count}. Host: ${await host.locator('.birthday-session').innerText()}. Presentation: ${await stage.locator('main').innerText()}`, { cause })
        })
        await expect.poll(() => stage.locator('.games-grid .done').count()).toBe(count)
        expect(await host.locator('.test-roster li').count()).toBe(8)
      }
      const finish = async (count: number) => { await button(host, 'Final results').click(); await back(count) }
      await start('quiz')
      await button(host, 'Open voting').click()
      await stage.getByRole('heading', { name: board.slots[15]!.label, exact: true }).waitFor()
      const clock = stage.getByLabel('Verbleibende Sekunden')
      await clock.waitFor()
      expect(await stage.getByText('Geheime Quizauflösung').count()).toBe(0)
      expect(await stage.getByText('Private Lösung').count()).toBe(0)
      expect(await stage.locator('.public-game button').count()).toBe(0)
      await screenshot(stage, 'presentation-quiz-1920x1080')
      const seconds = Number.parseInt(await clock.innerText(), 10)
      await stage.close()
      stage = await open()
      await stage.getByLabel('Verbleibende Sekunden').waitFor()
      const reopenedSeconds = Number.parseInt(await stage.getByLabel('Verbleibende Sekunden').innerText(), 10)
      expect(reopenedSeconds).toBeLessThanOrEqual(seconds)
      await host.reload({ waitUntil: 'domcontentloaded' })
      await button(host, 'Lock voting').waitFor()
      expect((await host.locator('.bar-right .code').innerText()).trim()).toBe(code)
      await phone.locator('.opt-grid button').nth(1).click()
      await button(phone, 'Lock it in').click()
      await button(host, 'Reveal').click()
      await stage.getByText('Geheime Quizauflösung', { exact: true }).waitFor()
      await stage.reload({ waitUntil: 'domcontentloaded' })
      await stage.getByText('Geheime Quizauflösung', { exact: true }).waitFor()
      await finish(1)
      const manualPoints = stage.locator('.standings li').filter({ hasText: 'Mensch' })
      await manualPoints.getByText('800 Punkte', { exact: true }).waitFor()
      await host.reload({ waitUntil: 'domcontentloaded' })
      await host.locator('.test-roster').getByText('Bot 07', { exact: true }).waitFor()
      expect(await manualPoints.innerText()).toContain('800 Punkte')
      const tie = host.getByLabel('Wer wählt als Nächstes?')
      if (await tie.count()) {
        await tie.selectOption({ label: 'Mensch' })
        await stage.getByText('Mensch darf das nächste Spiel auswählen.', { exact: true }).waitFor()
      }

      await start('draw')
      await button(host, 'Collect answers').click()
      await host.locator('.lcount').filter({ hasText: /7\s*\/\s*8/ }).waitFor()
      await button(host, 'Lock answers').click()
      await button(host, /^Start the vote/).click()
      await stage.locator('.gallery figure').first().waitFor()
      expect(await stage.locator('.gallery .author').count()).toBe(0)
      expect(await stage.getByText('Peek at votes', { exact: true }).count()).toBe(0)
      await host.reload({ waitUntil: 'domcontentloaded' })
      await button(host, 'Open voting').click()
      await host.locator('.lcount').filter({ hasText: /7\s*\/\s*8/ }).waitFor()
      await button(host, 'Lock voting').click()
      expect(await stage.locator('.gallery .author').count()).toBe(0)
      await button(host, 'Reveal').click()
      await expect.poll(() => stage.locator('.gallery .author').count()).toBe(7)
      await finish(2)

      await start('tier')
      await stage.getByText('Wohin gehört das Objekt?', { exact: true }).waitFor()
      expect(await stage.getByText('Richtiges Ranking', { exact: true }).count()).toBe(0)
      await button(host, 'TIER MATCH starten').click()
      await stage.getByLabel('Verbleibende Sekunden').waitFor()
      await host.getByText('7/8 Rankings bestätigt', { exact: true }).waitFor()
      await button(host, 'Eingabe beenden').click()
      await stage.getByText('Richtiges Ranking', { exact: true }).waitFor()
      await finish(3)

      await start('map')
      await stage.getByText('Finde den Ort auf der Karte.', { exact: true }).waitFor()
      expect(await stage.getByText('Private Zielmarke').count()).toBe(0)
      host.once('dialog', dialog => dialog.accept())
      await button(host, 'Spiel abbrechen · ohne Punkte zurück').click()
      await stage.locator('.games-grid').waitFor()
      expect(await stage.locator('.games-grid .done').count()).toBe(3)
      await start('map')
      await button(host, /^MAP ATTACK starten/).click()
      await stage.getByLabel('Verbleibende Sekunden').waitFor()
      await phone.locator('.map-status[role="status"]').waitFor({ state: 'hidden' })
      await phone.locator('.maplibregl-canvas').click()
      await button(phone, 'Antwort bestätigen').click()
      await button(host, 'Eingabe beenden').click()
      await button(host, 'Auflösung starten').click()
      await stage.locator('.map-result-badge').first().waitFor()
      await stage.locator('.map-status[role="status"]').waitFor({ state: 'hidden' })
      await screenshot(stage, 'presentation-map-reveal-1920x1080')
      await button(host, /Runde abschließen/).click()
      await back(4)

      await start('versus')
      await button(host, 'Turnier erstellen').click()
      await stage.getByRole('region', { name: 'Turnierbaum' }).waitFor()
      expect(await stage.locator('.host-controls').count()).toBe(0)
      for (let match = 0; match < 7; match++) {
        await button(host, 'Duell starten').click()
        await host.getByLabel('Sieger des laufenden Duells').selectOption({ index: 1 })
        await button(host, 'Ergebnis bestätigen · +1000 Punkte').click()
      }
      await stage.getByText('Der Champion steht fest!', { exact: true }).waitFor()
      await button(host, 'Turnier abschließen').click()
      await finish(5)

      await start('photo')
      await host.getByText('7 gültige Einreichungen', { exact: true }).waitFor({ timeout: 35_000 })
      await button(host, 'Upload beenden').click()
      for (let match = 0; match < 6; match++) {
        await stage.locator('.photo-duel').getByRole('heading', { name: new RegExp(`Duell ${match + 1}$`) }).waitFor()
        await stage.locator('.photo-duel img').first().waitFor()
        expect(await stage.locator('.photo-duel .owner, .photo-duel .btn, input[type="file"]').count()).toBe(0)
        await button(host, 'Bild A ×20').click()
        await button(host, 'Abstimmung beenden').click()
        await button(host, 'Ergebnis enthüllen').click()
        if (match === 0) {
          await stage.locator('.photo-duel .owner').first().waitFor()
          await stage.locator('.photo-duel .vote-names li').first().waitFor()
          await screenshot(stage, 'presentation-photo-reveal-1920x1080')
        }
        if (match < 5) await button(host, 'Nächstes Duell starten').click()
      }
      await stage.locator('.photo-champion').waitFor()
      await button(host, 'Runde abschließen').click()
      await back(6)
      await screenshot(stage, 'presentation-board-after-games-1920x1080')
      expect(await stage.locator('.games-grid .empty').count()).toBe(10)
      await stage.close()
    } finally { await browser.close() }
  }, 330_000)
})
