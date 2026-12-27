import { chromium } from 'playwright'
import { describe, expect, it } from 'vitest'

describe.skipIf(process.env.DOOT_HORSE_E2E !== '1')('Pferderennen multiplayer preview', () => {
  it('runs all three races through the host, two phones and a spectator', async () => {
    const browser = await chromium.launch({ channel: 'msedge', args: ['--no-proxy-server'] })
    try {
      const page = await browser.newPage()
      page.on('pageerror', error => console.error(error))
      await page.goto(`${process.env.DOOT_BOARD_URL ?? 'http://localhost:3000'}/dev/horse-race`)
      const mika = page.getByRole('region', { name: 'Mika', exact: true })
      const lea = page.getByRole('region', { name: 'Lea', exact: true })
      const spectator = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Zuschauerpräsentation', exact: true }) }).first()
      const host = page.getByLabel('Rennregie')
      const button = (name: string) => host.getByRole('button', { name, exact: true })
      async function bet(phone: typeof mika, pick: string, stake: number) {
        await phone.getByLabel('Ass für die Punktewette').selectOption(pick)
        await phone.getByLabel('Punkteeinsatz').fill(String(stake))
        await phone.getByRole('button', { name: 'Punktewette bestätigen' }).click()
        await phone.getByText('Bestätigt:', { exact: false }).waitFor()
      }

      await host.getByLabel('Freiwillige Partywette').check()
      await button('Wettphase öffnen').click()
      for (let race = 1; race <= 3; race++) {
        if (race > 1) await button('Nächstes Rennen starten').click()
        await mika.getByRole('heading', { name: `Rennen ${race} von 3` }).waitFor()
        await bet(mika, 'pik', 100)
        if (race === 1) {
          await bet(mika, 'herz', 60)
          await mika.getByText('Bestätigt: Herz, 60 Punkte').waitFor()
          await mika.getByRole('button', { name: 'Ich nehme teil' }).click()
          await mika.getByLabel('Ass für die Partywette').selectOption('herz')
          await mika.getByRole('button', { name: 'Partywette bestätigen' }).click()
          await mika.getByText('Teilnahme bestätigt · Einsatz: 0').waitFor()
          await lea.getByRole('button', { name: 'Ich nehme teil' }).click()
          await lea.getByLabel('Ass für die Partywette').selectOption('karo')
          await lea.getByLabel('Freiwilliger Schluckeinsatz').fill('2')
          await lea.getByRole('button', { name: 'Partywette bestätigen' }).click()
        }
        await bet(lea, 'kreuz', race === 1 ? 50 : 0)
        await host.getByText('2 von 2 Punktewetten bestätigt').waitFor()
        expect(await spectator.locator('.horse-lane li strong').count()).toBe(0)
        await button('Wetten schließen').click()
        await mika.getByText('Das Rennen findet am Tisch statt. Du kannst dein Handy weglegen.').waitFor()
        expect(await spectator.locator('.horse-lane li strong').count()).toBe(2)
        await host.getByLabel('Gewinner-Ass').selectOption('pik')
        await button('Ergebnis enthüllen').click()
        if (race === 1) {
          await mika.getByText('−60 Gameshow-Punkte').waitFor()
          await host.getByLabel('Gewinner-Ass').selectOption('herz')
          await button('Ergebnis korrigieren').click()
          await mika.getByText('+60 Gameshow-Punkte').waitFor()
          await mika.getByText('2 Schlucke zum freiwilligen Verteilen').waitFor()
          await lea.getByRole('button', { name: 'Aus der Schluckwette aussteigen' }).click()
          await lea.getByText('Keine Teilnahme an der Schluckwette').waitFor()
          await mika.getByText('0 Schlucke zum freiwilligen Verteilen').waitFor()
        } else {
          await mika.getByText(`+${race === 3 ? 200 : 100} Gameshow-Punkte`).waitFor()
        }
        await button('Punkte verbindlich verrechnen').click()
        await mika.getByText(`Gesamt: ${[160, 260, 460][race - 1]} Punkte`, { exact: true }).waitFor()
        await lea.getByText('Gesamt: 100 Punkte', { exact: true }).waitFor()
      }
      await button('Pferderennen abschließen').click()
      await button('Pferderennen abschließen').waitFor({ state: 'hidden' })
    } finally { await browser.close() }
  }, 90000)
})
