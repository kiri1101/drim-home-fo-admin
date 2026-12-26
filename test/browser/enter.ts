import { expect, type Browser, type BrowserContext } from '@playwright/test'
import { askLaravel, becomeSuperadmin, PASSWORD, Phone, signUp, type Person } from '../admins'

export interface Entry {
  admin: Person
  cookies: Awaited<ReturnType<BrowserContext['cookies']>>
  revoke: () => void
}

export async function enterAsSuperadmin(browser: Browser): Promise<Entry> {
  const admin = await signUp('Clarisse')
  const revoke = await becomeSuperadmin(admin)
  try {
    const page = await browser.newPage()
    await page.goto('/connexion')
    await page.waitForLoadState('networkidle')
    await page.getByLabel('E-mail').fill(admin.email)
    await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL('/connexion/activer')
    await expect(page.locator('.key')).not.toBeEmpty()
    const phone = new Phone((await page.locator('.key').textContent())!)
    await page.getByLabel('Code à 6 chiffres').fill(await phone.code())
    await page.getByRole('button', { name: 'Activer' }).click()
    const recovery = await page.getByRole('list', { name: 'Codes de secours' }).getByRole('listitem').first().textContent()
    await page.getByRole('button', { name: 'J’ai gardé mes codes' }).click()
    await expect(page).toHaveURL('/')
    const cookies = await page.context().cookies()
    await page.close()
    expect((await askLaravel('/auth/two-factor/challenge', admin.token, { recovery_code: recovery })).status).toBe(204)
    return { admin, cookies, revoke }
  } catch (cause) {
    revoke()
    throw cause
  }
}
