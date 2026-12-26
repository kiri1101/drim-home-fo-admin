import { expect, type Page } from '@playwright/test'

const WIDTHS = [375, 640, 768, 1024, 1280, 1536]

export const problems: string[] = []

export function watch(page: Page): void {
  page.on('console', message => ['error', 'warning'].includes(message.type()) && problems.push(message.text()))
  page.on('pageerror', error => problems.push(error.message))
}

export async function layoutHolds(page: Page, name: string, openAt: () => Promise<void> = async () => {}): Promise<void> {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 })
    await openAt()
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    const widest = wide > 0 ? await page.evaluate(() => [...document.querySelectorAll('body *')].filter(node => node.getBoundingClientRect().right > window.innerWidth).map(node => node.outerHTML.slice(0, 100)).slice(0, 5)) : []
    expect(wide, `${name} at ${width}px scrolls sideways: ${widest.join(' ')}`).toBeLessThanOrEqual(0)
    if (width < 1024) {
      const small = await page.locator('main button:visible, main a:visible, header button:visible, input:visible, .dialog button:visible').evaluateAll(controls => controls.filter(control => (control.closest('label') ?? control).getBoundingClientRect().height < 44).map(control => control.outerHTML.slice(0, 120)))
      expect(small, `${name} at ${width}px has small touch targets`).toEqual([])
    }
    if (process.env.SHOTS && [375, 1280].includes(width)) {
      await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png`, fullPage: true })
    }
  }
}
