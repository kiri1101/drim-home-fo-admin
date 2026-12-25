import { expect, test, type Page } from '@playwright/test'
import { becomeSuperadmin, PASSWORD, Phone, signUp, type Person } from '../admins'

const WIDTHS = [375, 640, 768, 1024, 1280, 1536]

let person: Person
let revoke: (() => void) | undefined
const problems: string[] = []

function watch(page: Page): void {
  page.on('console', message => ['error', 'warning'].includes(message.type()) && problems.push(message.text()))
  page.on('pageerror', error => problems.push(error.message))
}

async function layoutHolds(page: Page, name: string): Promise<void> {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 })
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(wide, `${name} at ${width}px scrolls sideways`).toBeLessThanOrEqual(0)
    if (width < 1024) {
      const small = await page.locator('main button:visible, main a:visible, header button:visible, input:visible').evaluateAll(controls => controls.filter(control => control.getBoundingClientRect().height < 44).map(control => control.outerHTML.slice(0, 120)))
      expect(small, `${name} at ${width}px has small touch targets`).toEqual([])
    }
    if (process.env.SHOTS && [375, 1280].includes(width)) {
      await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png`, fullPage: true })
    }
  }
}

async function signIn(page: Page): Promise<void> {
  await page.goto('/connexion')
  await page.waitForLoadState('networkidle')
  await page.getByLabel('E-mail').fill(person.email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD)
  await page.keyboard.press('Enter')
}

test.beforeAll(async () => {
  person = await signUp('Clarisse')
  revoke = await becomeSuperadmin(person)
})
test.afterAll(() => revoke?.())
test.beforeEach(() => {
  problems.length = 0
})

test('an admin turns the protection on, signs out, and comes back with a code, then a recovery code', async ({ page, context }) => {
  test.setTimeout(150_000)
  const copied: string[] = []
  await context.exposeFunction('keepCopy', (text: string) => copied.push(text))
  await context.addInitScript(() => {
    navigator.clipboard.writeText = text => (window as unknown as { keepCopy: (text: string) => Promise<void> }).keepCopy(text)
  })
  watch(page)

  await page.goto('/')
  await expect(page).toHaveURL('/connexion')
  await layoutHolds(page, 'connexion')

  await signIn(page)
  await expect(page).toHaveURL('/connexion/activer')
  const image = page.getByAltText('Code QR à scanner avec l’application')
  await expect(image).toBeVisible()
  expect(await image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await layoutHolds(page, 'activer')

  const phone = new Phone((await page.locator('.key').textContent())!)
  await page.getByLabel('Code à 6 chiffres').fill(await phone.code())
  await page.getByRole('button', { name: 'Activer' }).click()
  await expect(page.getByRole('heading', { name: 'Gardez vos codes de secours' })).toBeFocused()
  const codes = await page.getByRole('list', { name: 'Codes de secours' }).getByRole('listitem').allTextContents()
  expect(codes).toHaveLength(8)
  await page.getByRole('button', { name: 'Copier les codes' }).click()
  await expect(page.getByRole('button', { name: 'Codes copiés' })).toBeVisible()
  expect(copied).toEqual([codes.join('\n')])
  await layoutHolds(page, 'secours')
  await page.getByRole('button', { name: 'J’ai gardé mes codes' }).click()
  await expect(page.getByRole('heading', { name: 'Identités à vérifier' })).toBeVisible()
  await layoutHolds(page, 'accueil')

  await page.setViewportSize({ width: 375, height: 800 })
  expect(await page.locator('.whoami__name').evaluate(name => name.scrollWidth <= name.clientWidth), 'the name is cut on a phone').toBe(true)
  await page.locator('.whoami__name').evaluate((name) => {
    name.textContent = 'Marie-Antoinette-Joséphine'
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'a long name pushes the page sideways').toBeLessThanOrEqual(0)
  await page.locator('.whoami__name').evaluate((name) => {
    name.textContent = 'Clarisse'
  })
  await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Identités' })).toBeVisible()
  if (process.env.SHOTS) {
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${process.env.SHOTS}/menu-375.png` })
  }
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Ouvrir le menu' })).toBeFocused()
  await page.setViewportSize({ width: 1280, height: 800 })

  await page.getByRole('button', { name: 'Clarisse' }).click()
  await page.getByRole('menuitem', { name: 'Se déconnecter' }).click()
  await expect(page).toHaveURL('/connexion')
  expect(problems).toEqual([])

  await signIn(page)
  await expect(page).toHaveURL('/connexion/code')
  await layoutHolds(page, 'code')
  await page.getByLabel('Code à 6 chiffres').fill('abc def')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Ce code n’est pas le bon, ou il a expiré.')).toBeVisible()
  await expect(page.getByLabel('Code à 6 chiffres')).toBeFocused()
  await layoutHolds(page, 'faux')
  await page.goto('/')
  await expect(page).toHaveURL('/connexion/code')
  await page.waitForLoadState('networkidle')
  await page.getByLabel('Code à 6 chiffres').fill(await phone.code())
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(page).toHaveURL('/')

  await context.clearCookies()
  await signIn(page)
  await page.getByRole('button', { name: 'Utiliser un code de secours' }).click()
  await layoutHolds(page, 'perdu')
  await page.getByLabel('Code de secours').fill(codes[0]!)
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(page).toHaveURL('/')
})

test('someone without the right is told so, and stays outside', async ({ page }) => {
  const renter = await signUp('Paul')
  await page.goto('/connexion')
  await page.waitForLoadState('networkidle')
  await page.getByLabel('E-mail').fill(renter.email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('alert')).toHaveText('Ce compte n’a pas accès à l’administration.')
  await expect(page).toHaveURL('/connexion')
})

test('every page sends the security headers', async ({ request }) => {
  for (const path of ['/connexion', '/api/auth/account']) {
    const headers = (await request.get(path)).headers()
    expect(headers['x-content-type-options'], path).toBe('nosniff')
    expect(headers['x-frame-options'], path).toBe('DENY')
    expect(headers['referrer-policy'], path).toBe('no-referrer')
    expect(headers['access-control-allow-origin'], path).toBeUndefined()
    expect(headers['content-security-policy'], path).toContain("frame-ancestors 'none'")
  }
  const policy = (await request.get('/connexion')).headers()['content-security-policy']
  expect(policy).toMatch(/script-src 'self' 'strict-dynamic' 'nonce-[^']+'(;|$)/)
  expect(policy).toMatch(/connect-src 'self'(;|$)/)
  expect(policy).toMatch(/img-src 'self' data:(;|$)/)
})
