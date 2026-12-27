import { describe, expect, it } from 'vitest'
import { chromium } from 'playwright'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

describe.skipIf(process.env.DOOT_MOBILE_E2E !== '1')('birthday responsive browser layouts', () => {
  it('shows 16 slots, round navigation, BYEs and a champion without mobile overflow', async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true })
    const origin = process.env.DOOT_BOARD_URL ?? 'http://127.0.0.1:3107'
    const errors: string[] = []
    try {
      const page = await browser.newPage()
      page.on('pageerror', e => errors.push(e.message))
      for (const width of [320, 375, 390, 430, 1440]) {
        await page.setViewportSize({ width, height: 1000 })
        for (const players of [4, 8, 16]) {
          await page.goto(`${origin}/dev/birthday-preview?players=${players}${width >= 700 ? '&host=1' : ''}`)
          await page.locator('.birthday-board').waitFor()
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
          if (width < 700) {
            expect(await page.locator('.game-tile:visible').count()).toBe(16)
            const tile = page.locator('.game-tile').first()
            const size = (await tile.boundingBox())!
            expect(size.height).toBeGreaterThanOrEqual(44); expect(size.width).toBeGreaterThanOrEqual(44)
            await tile.getByRole('button', { name: 'Details', exact: true }).click()
            await page.locator('.board-detail').getByRole('heading', { name: 'Eine vollständige Frage mit einem langen Titel', exact: true }).waitFor()
            await page.locator('.board-detail button').last().click()
            expect(await page.locator('.game-tile.done').count()).toBe(1)
            await expect.poll(() => page.locator('.game-tile.current').count()).toBe(1)
            const rounds = page.locator('.round-path button')
            expect(await rounds.count()).toBe(Math.log2(players))
            for (let r = 0; r < await rounds.count(); r++) {
              await rounds.nth(r).click()
              expect(await rounds.nth(r).getAttribute('aria-pressed')).toBe('true')
              expect(await page.locator('.mobile-match:visible').count()).toBe(players / 2 ** (r + 1))
              expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
            }
            await page.locator('.match-detail-trigger').first().click()
            await page.locator('.match-dialog button').click()
          } else {
            expect(await page.locator('.game-tile:visible').count()).toBe(16)
            expect(await page.locator('.bracket-scroll:visible').count()).toBe(1)
            expect(await page.locator('.match:visible').count()).toBe(players - 1)
          }
          await page.screenshot({ path: join(tmpdir(), `doot-mobile-${width}-${players}.png`), fullPage: true })
        }
      }
      await page.setViewportSize({ width: 320, height: 850 })
      await page.goto(`${origin}/dev/birthday-preview?players=6`)
      await page.locator('.round-path button').first().click()
      expect(await page.locator('.mobile-matches').innerText()).toContain('Freilos')
      for (const width of [320, 375, 390, 430]) {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(`${origin}/dev/birthday-preview?players=16`)
        await page.locator('.game-tile').first().waitFor()
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
        const box = (await page.locator('.game-tile').first().boundingBox())!
        expect(box.width).toBeGreaterThanOrEqual(44)
        expect(box.height).toBeGreaterThanOrEqual(44)
        await page.screenshot({ path: join(tmpdir(), `doot-phone-board-${width}.png`), fullPage: true })
      }
      await page.goto(`${origin}/dev/birthday-preview?players=16&stage=finished`)
      await page.locator('.champion').waitFor()
      expect(await page.locator('.mobile-progress').innerText()).toContain('15 von 15')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.screenshot({ path: join(tmpdir(), 'doot-mobile-champion.png'), fullPage: true })
      expect(errors).toEqual([])
    } finally { await browser.close() }
  }, 180000)
})
