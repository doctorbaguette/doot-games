import { chromium } from 'playwright'
import { describe, expect, it } from 'vitest'

describe.skipIf(process.env.DOOT_TIER_MATCH_E2E !== '1')('TIER MATCH touch layout', () => {
  it('supports touch drag, vertical autoscroll, taps and card wrapping without overflow', async () => {
    const browser = await chromium.launch({ channel: 'msedge' })
    const origin = process.env.DOOT_BOARD_URL ?? 'http://127.0.0.1:3107'
    try {
      for (const [width, count] of [[320, 30], [375, 5], [390, 15], [430, 20]] as const) {
        const context = await browser.newContext({ viewport: { width, height: 560 }, hasTouch: true, isMobile: true })
        await context.route('https://fonts.googleapis.com/**', route => route.abort())
        const page = await context.newPage()
        await page.goto(`${origin}/dev/tier-match?count=${count}`, { waitUntil: 'domcontentloaded' })
        const pool = page.locator('[data-tier-row="pool"]')
        const cards = page.locator('.tier-match-board .tier-card')
        const first = pool.getByRole('button', { name: 'Objekt 1', exact: true })
        await first.scrollIntoViewIfNeeded({ timeout: 20000 })
        expect(await cards.count()).toBe(count)
        const box = (await first.boundingBox())!
        const x = Math.round(box.x + box.width / 2)
        const y = Math.round(box.y + box.height / 2)
        const cdp = await context.newCDPSession(page)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 8 }] })
        await page.locator('.drag-ghost').waitFor({ timeout: 5000 })
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
        const s = (await page.locator('[data-tier-row="S"]').boundingBox())!
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(s.x + s.width / 2), y: Math.round(s.y + s.height / 2) }] })
        await expect.poll(() => page.locator('[data-tier-row="S"].hovering').count()).toBe(1)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        const inS = page.locator('[data-tier-row="S"]').getByRole('button', { name: 'Objekt 1', exact: true })
        await inS.waitFor()
        await inS.tap()
        await page.getByRole('button', { name: 'In Tier D' }).tap()
        const inD = page.locator('[data-tier-row="D"]').getByRole('button', { name: 'Objekt 1', exact: true })
        await inD.tap()
        await page.getByRole('button', { name: 'In den Bilderpool' }).tap()
        await first.waitFor()
        expect(await cards.count()).toBe(count)
        expect(box.height).toBeGreaterThanOrEqual(44)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
        await context.close()
      }
    } finally { await browser.close() }
  }, 90000)
})
