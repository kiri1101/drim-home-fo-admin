import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { askLaravel, becomeSuperadmin, confirmEmailOf, PASSWORD, Phone, signUp, type Person } from '../admins'
import { canPublish, emptyQueue, pdf, sendIdentity } from '../identities'
import { mailsTo } from '../mailpit'
import { layoutHolds, problems, watch } from './screen'

let admin: Person
let cookies: Awaited<ReturnType<BrowserContext['cookies']>>
let revoke: (() => void) | undefined

async function applicant(firstName: string, role: 'renter' | 'agent' = 'renter'): Promise<Person> {
  const person = await signUp(firstName, role)
  await confirmEmailOf(person)
  return person
}

const number = () => `E2E-${randomUUID()}`
const approve = (page: Page) => page.getByRole('main').getByRole('button', { name: 'Approuver' })

async function openListEnd(page: Page): Promise<void> {
  await page.goto('/')
  const pages = /sur (\d+)/.exec(await page.getByRole('main').textContent() ?? '')?.[1]
  if (pages !== undefined) {
    await page.goto(`/?page=${pages}`)
  }
  await page.waitForLoadState('networkidle')
}

async function open(page: Page, id: string): Promise<void> {
  await page.goto(`/identites/${id}`)
  await page.waitForLoadState('networkidle')
}

test.beforeAll(async ({ browser }) => {
  admin = await signUp('Clarisse')
  revoke = await becomeSuperadmin(admin)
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
  cookies = await page.context().cookies()
  await page.close()
  expect((await askLaravel('/auth/two-factor/challenge', admin.token, { recovery_code: recovery })).status).toBe(204)
})
test.afterAll(async () => {
  await emptyQueue(admin).finally(() => revoke?.())
})
test.beforeEach(async ({ context }) => {
  problems.length = 0
  await context.addCookies(cookies)
})

test('an agent sends documents, the admin compares and approves, and the agent can publish', async ({ page }) => {
  test.setTimeout(90_000)
  watch(page)
  const agent = await applicant('Jean', 'agent')
  const id = await sendIdentity(agent, 'cni', number())
  const downloads: string[] = []
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith(`/api/verifications/${id}/`)) {
      downloads.push(pathname)
    }
  })
  let release = (): void => {}
  await page.route(`**/api/verifications/${id}/verso`, async (route) => {
    await new Promise<void>((done) => {
      release = done
    })
    await route.continue()
  })

  await openListEnd(page)
  const row = page.getByRole('row', { name: /Jean Test/ })
  await expect(row).toContainText('Agence Test')
  await expect(row).toContainText('Carte d’identité')
  await expect(page.getByRole('link', { name: /Identités \d+ en attente/ })).toBeVisible()
  await layoutHolds(page, 'liste')
  await row.getByRole('link', { name: 'Vérifier l’identité de Jean Test' }).click()

  await expect(page.getByRole('heading', { name: 'Jean Test' })).toBeVisible()
  await expect(page.getByAltText('Recto : Jean Test')).toBeVisible()
  await expect(page.getByAltText('Photo de la personne : Jean Test')).toBeVisible()
  await expect(approve(page)).toBeDisabled()
  release()
  await expect(page.getByAltText('Verso : Jean Test')).toBeVisible()
  await expect(approve(page)).toBeEnabled()
  await layoutHolds(page, 'fiche')

  const enlarge = page.getByRole('button', { name: 'Agrandir : Recto' })
  await enlarge.click()
  await expect(page.getByRole('dialog', { name: 'Recto, Jean Test' }).getByRole('img')).toBeVisible()
  await layoutHolds(page, 'agrandir')
  await page.keyboard.press('Escape')
  await expect(enlarge).toBeFocused()
  expect(downloads.map(path => path.split('/').pop()).sort()).toEqual(['photo', 'recto', 'verso'])

  await approve(page).click()
  const dialog = page.getByRole('dialog', { name: 'Approuver l’identité de Jean Test ?' })
  await expect(dialog).toContainText('Jean pourra publier ses annonces')
  await layoutHolds(page, 'approuver')
  expect(await canPublish(agent)).toBe(false)
  await dialog.getByRole('button', { name: 'Approuver' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('main').getByRole('status')).toHaveText('L’identité de Jean Test est approuvée.')
  await expect(page.getByRole('row', { name: /Jean Test/ })).toHaveCount(0)
  expect(await canPublish(agent)).toBe(true)
  expect(problems).toEqual([])
})

test('a refusal needs a reason, and the person receives it word for word', async ({ page }) => {
  watch(page)
  const person = await applicant('Aïcha')
  await open(page, await sendIdentity(person, 'passport', number()))
  await expect(page.getByText('Verso')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Compte agent' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Refuser' }).click()
  const dialog = page.getByRole('dialog', { name: 'Refuser l’identité d’Aïcha Test' })
  await dialog.getByRole('button', { name: 'Refuser' }).click()
  await expect(dialog.getByText('Écrivez la raison du refus.')).toBeVisible()
  await expect(dialog.getByLabel('Message pour Aïcha')).toBeFocused()
  await expect(dialog).toContainText('Aïcha pourra envoyer de nouveaux documents dans 24 heures.')
  const message = dialog.getByLabel('Message pour Aïcha')
  await dialog.getByRole('button', { name: 'Document expiré' }).click()
  await expect(message).toHaveValue('Votre document a expiré. Envoyez un document encore valable.')
  await message.press('End')
  await message.pressSequentially(' Merci, Aïcha.')
  await expect(dialog.getByText('Écrivez la raison du refus.')).toHaveCount(0)
  await layoutHolds(page, 'refuser')
  await dialog.getByRole('button', { name: 'Refuser' }).click()

  await expect(page.getByRole('main').getByRole('status')).toHaveText('L’identité d’Aïcha Test est refusée.')
  await expect.poll(async () => (await mailsTo(person.email)).some(mail => mail.replaceAll(/\s+/g, ' ').includes('Envoyez un document encore valable. Merci, Aïcha.'))).toBe(true)
  expect(problems).toEqual([])
})

test('approving stays impossible while a document is missing, until it loads', async ({ page }) => {
  const id = await sendIdentity(await applicant('Paul'), 'passport', number())
  await page.route(`**/api/verifications/${id}/photo`, route => route.fulfill({ status: 502, json: {} }))
  await open(page, id)
  await expect(page.getByAltText('Passeport : Paul Test')).toBeVisible()
  await expect(page.getByText('Ce document ne s’ouvre pas')).toBeVisible()
  await expect(approve(page)).toBeDisabled()
  await layoutHolds(page, 'document')

  await page.unroute(`**/api/verifications/${id}/photo`)
  await page.route(`**/api/verifications/${id}/photo`, route => route.fulfill({ status: 200, contentType: 'image/png', body: 'pas une image' }), { times: 1 })
  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(page.getByText('Ce document ne s’ouvre pas')).toBeVisible()
  await expect(approve(page)).toBeDisabled()
  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(approve(page)).toBeEnabled()
})

for (const framed of [true, false]) {
  test(`a PDF ${framed ? 'shows in the page' : 'opens in a new tab where the browser can’t show it in the page'}, and the admin must say they could read it`, async ({ page }) => {
    watch(page)
    if (!framed) {
      await page.addInitScript(() => Object.defineProperty(navigator, 'pdfViewerEnabled', { value: false }))
    }
    await open(page, await sendIdentity(await applicant('Grâce'), 'passport', number(), pdf('PASSEPORT GRACE')))
    await expect(page.getByAltText('Photo de la personne : Grâce Test')).toBeVisible()
    if (framed) {
      await expect(page.getByTitle('Passeport : Grâce Test')).toBeVisible()
    } else {
      const [tab] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: 'Ouvrir le document' }).click()])
      await tab.close()
    }
    await expect(approve(page)).toBeDisabled()
    await page.getByRole('checkbox', { name: 'J’ai pu lire ce document' }).check()
    await expect(approve(page)).toBeEnabled()
    await layoutHolds(page, framed ? 'pdf' : 'pdf-lien')
    await page.getByRole('checkbox', { name: 'J’ai pu lire ce document' }).uncheck()
    await expect(approve(page)).toBeDisabled()
    expect(problems).toEqual([])
  })
}

test('after too many requests, the decision waits but the admin can go back to the documents', async ({ page }) => {
  const id = await sendIdentity(await applicant('Marc'), 'passport', number())
  await open(page, id)
  await page.route(`**/api/verifications/${id}/review`, route => route.fulfill({ status: 429, json: { data: { retry_after: '30' } } }))
  for (const [button, title] of [['Approuver', 'Approuver l’identité de Marc Test ?'], ['Refuser', 'Refuser l’identité de Marc Test']] as const) {
    await page.getByRole('main').getByRole('button', { name: button }).click()
    const dialog = page.getByRole('dialog', { name: title })
    if (button === 'Refuser') {
      await dialog.getByRole('button', { name: 'Photo floue' }).click()
    }
    await dialog.getByRole('button', { name: button }).click()
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(dialog.getByRole('button', { name: button })).toBeDisabled()
    await dialog.getByRole('button', { name: 'Annuler' }).click({ timeout: 3000 })
    await expect(dialog).toHaveCount(0)
  }
})

test('goes to sign-in when the session ended before a request opens', async ({ page }) => {
  const id = await sendIdentity(await applicant('Zoé'), 'passport', number())
  await openListEnd(page)
  const ended = { status: 401, json: {} }
  await page.route(`**/api/verifications/${id}`, route => route.fulfill(ended))
  await page.route('**/api/auth/account', route => route.fulfill(ended))
  await page.getByRole('link', { name: 'Vérifier l’identité de Zoé Test' }).click()
  await expect(page).toHaveURL(/\/connexion/)
})

test('says when a colleague was faster, and offers the next request', async ({ page }) => {
  const [first, second] = [await sendIdentity(await applicant('Luc'), 'passport', number()), await sendIdentity(await applicant('Marie'), 'passport', number())]
  await open(page, first)
  await expect(approve(page)).toBeEnabled()
  expect((await askLaravel(`/admin/verifications/${first}/review`, admin.token, { decision: 'approve' })).status).toBe(200)

  await approve(page).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Approuver' }).click()
  await expect(page.getByText('Cette demande a déjà été approuvée par Clarisse Test.')).toBeFocused()
  await expect(page.getByRole('button', { name: 'Refuser' })).toHaveCount(0)
  await layoutHolds(page, 'traitee')
  await page.getByRole('link', { name: 'Voir la demande suivante' }).click()
  await expect(page).not.toHaveURL(`/identites/${first}`)
  await expect(page).toHaveURL(/\/identites\/[0-9a-f-]{36}$/)
  expect(second).toBeTruthy()
})

test('says when the document already belongs to a verified account, and leaves only the refusal', async ({ page }) => {
  const same = number()
  const [first, second] = [await sendIdentity(await applicant('Anne'), 'passport', same), await sendIdentity(await applicant('Eric'), 'passport', same)]
  expect((await askLaravel(`/admin/verifications/${first}/review`, admin.token, { decision: 'approve' })).status).toBe(200)
  await open(page, second)
  await approve(page).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Approuver' }).click()

  await expect(page.getByText('Ce numéro de document appartient déjà à un autre compte vérifié.')).toBeFocused()
  await expect(approve(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Refuser' })).toBeVisible()
  await layoutHolds(page, 'deja-utilise')
})

test('warns before the last refusal, and shows an empty, a long and a broken list', async ({ page }) => {
  const id = await sendIdentity(await applicant('Rose'), 'passport', number())
  await openListEnd(page)
  await page.route(`**/api/verifications/${id}`, async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...await response.json(), attempt: 3, isLastAttempt: true } })
  })
  await page.getByRole('link', { name: 'Vérifier l’identité de Rose Test' }).click()
  await expect(page.getByText('3e demande sur 3. Si vous refusez, cette personne ne pourra plus envoyer de documents.')).toBeVisible()
  await page.getByRole('button', { name: 'Refuser' }).click()
  await expect(page.getByRole('dialog')).toContainText('3e demande sur 3.')
  await expect(page.getByRole('dialog')).not.toContainText('24 heures')
  await layoutHolds(page, 'derniere')
  await page.getByRole('button', { name: 'Annuler' }).click()

  const queue = { people: [], waiting: 0, page: 1, lastPage: 1, readAt: new Date().toISOString() }
  const back = page.getByRole('main').getByRole('link', { name: 'Identités à vérifier' })
  await page.route('**/api/verifications?*', route => route.fulfill({ json: queue }))
  await back.click()
  await expect(page.getByRole('heading', { name: 'Personne n’attend' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Identités', exact: true })).toBeVisible()
  await layoutHolds(page, 'vide')

  await page.unroute('**/api/verifications?*')
  await page.route('**/api/verifications?*', route => route.fulfill({ status: 503, json: {} }))
  await page.getByRole('button', { name: 'Actualiser' }).click()
  await expect(page.getByText('La liste ne s’ouvre pas.')).toBeVisible()

  await page.unroute('**/api/verifications?*')
  await page.route('**/api/verifications?*', async (route) => {
    const response = await route.fetch()
    const current = new URL(route.request().url()).searchParams.get('page') === '2' ? 2 : 1
    await route.fulfill({ response, json: { ...await response.json(), page: current, lastPage: 2, people: [{ id, firstName: `Page${current}`, lastName: 'Test', isAgent: false, agencyName: null, document: 'passport', attempt: 1, sentAt: '2026-01-01T10:00:00Z' }] } })
  })
  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(page.getByText('Page 1 sur 2')).toBeVisible()
  await layoutHolds(page, 'pages')
  await page.getByRole('link', { name: 'Page suivante' }).click()
  await expect(page.getByRole('row', { name: /Page2 Test/ })).toBeVisible()
  await expect(page).toHaveURL('/?page=2')
})
