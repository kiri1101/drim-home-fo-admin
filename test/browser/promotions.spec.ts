import { expect, test, type Locator, type Page } from '@playwright/test'
import { dayLabel, fullDayLabel } from '../../shared/utils/days'
import { askLaravel, fromLaravel } from '../admins'
import { inDays, promotionBody, promotionName, quietNeighbourhood, removePromotions, type Place } from '../promotions'
import { enterAsSuperadmin, type Entry } from './enter'
import { layoutHolds, problems, watch } from './screen'

test.use({ actionTimeout: 15_000 })

let entry: Entry | undefined
let place: Place

test.beforeAll(async ({ browser }) => {
  entry = await enterAsSuperadmin(browser)
  place = await quietNeighbourhood(entry.admin)
})
test.afterAll(() => {
  try {
    removePromotions()
  } finally {
    entry?.revoke()
  }
})
test.beforeEach(async ({ context }) => {
  problems.length = 0
  await context.addCookies(entry!.cookies)
})

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path)
  await page.waitForLoadState('networkidle')
}

async function pick(page: Page, field: Locator, day: string): Promise<void> {
  await field.click()
  const calendar = page.getByRole('dialog', { name: 'Choisir une date' })
  await calendar.getByRole('button', { name: 'Choisir l’année' }).click()
  await calendar.locator('.day__choice', { hasText: day.slice(0, 4) }).click()
  await calendar.locator('.day__choice').nth(Number(day.slice(5, 7)) - 1).click()
  await calendar.locator('.day__date[aria-disabled="false"]').getByText(String(Number(day.slice(8))), { exact: true }).click()
  await expect(calendar).toHaveCount(0)
}

const create = async (days: { first_day: string, last_day: string }) => (await fromLaravel<{ data: { id: string, name: string } }>('/admin/promotions', entry!.admin.token, promotionBody(place, days))).data

test('an admin prepares a promotion for one neighbourhood, checks it, changes it and deletes it', async ({ page }) => {
  test.setTimeout(120_000)
  watch(page)
  const [name, year] = [promotionName(), Number(inDays(0).slice(0, 4)) + 1]
  const [first, last] = [`${year}-03-15`, `${year}-06-30`]
  await open(page, '/')
  await page.getByRole('link', { name: 'Promotions' }).click()
  await page.getByRole('link', { name: 'Créer une promotion' }).click()
  await expect(page.getByRole('heading', { name: 'Créer une promotion' })).toBeVisible()
  await page.waitForLoadState('networkidle')

  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(page.getByLabel('Nom')).toBeFocused()
  await expect(page.getByText('Donnez un nom à la promotion.')).toBeVisible()
  await expect(page.getByText('Choisissez le dernier jour.')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await layoutHolds(page, 'promo-manque')

  await page.getByLabel('Nom').fill(name)
  await expect(page.getByRole('combobox', { name: 'Formule offerte Agent Pro' })).toBeVisible()
  const calendar = page.getByRole('dialog', { name: 'Choisir une date' })
  await layoutHolds(page, 'promo-calendrier', async () => {
    await page.keyboard.press('Escape')
    await expect(calendar).toHaveCount(0)
    await page.getByLabel('Premier jour').click()
    await expect(calendar).toBeInViewport({ ratio: 1 })
  })
  await page.keyboard.press('Escape')
  await pick(page, page.getByLabel('Premier jour'), first)
  await expect(page.getByLabel('Premier jour')).toHaveValue(`15 mars ${year}`)
  await pick(page, page.getByLabel('Dernier jour'), last)
  await expect(page.getByText('Premier rappel, puis les 1er, 5 et 7 juillet.')).toBeVisible()
  await expect(page.getByText('Chaque agent garde 2 annonces en ligne. Les autres passent en brouillon.')).toBeVisible()

  await page.getByRole('button', { name: 'Certains agents' }).click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(page.getByText('Choisissez au moins un quartier ou une date d’inscription.')).toBeVisible()
  await page.getByLabel('Quartiers').fill('Zzz')
  await expect(page.locator('.choice__none')).toHaveText('Aucun quartier trouvé')
  await page.getByLabel('Quartiers').fill(place.name)
  await page.getByRole('option', { name: place.name, exact: true }).click()
  await expect(page.getByRole('button', { name: `Retirer ${place.name}` })).toBeVisible()
  await expect(page.getByText('Aucun quartier trouvé')).toHaveCount(0)
  await expect(page.getByText('Aucun agent ne remplit ces conditions aujourd’hui.')).toBeVisible()
  await layoutHolds(page, 'promo-groupe')

  await page.getByRole('button', { name: 'Continuer' }).click()
  const dialog = page.getByRole('dialog', { name: `Créer la promotion « ${name} » ?` })
  await expect(dialog).toContainText(`Agents du quartier ${place.name}.`)
  await expect(dialog).toContainText(`du 15 mars au 30 juin ${year}`)
  await layoutHolds(page, 'promo-confirmer')
  await dialog.getByRole('button', { name: 'Créer la promotion' }).click()

  await expect(page.getByRole('main').getByRole('status')).toHaveText(`« ${name} » est créée.`)
  await expect(page.getByText(`Commence le 15 mars ${year}`)).toBeVisible()
  await layoutHolds(page, 'promo-prevue')

  await page.getByRole('link', { name: 'Modifier' }).click()
  await expect(page.getByLabel('Nom')).toHaveValue(name)
  await expect(page.getByRole('button', { name: `Retirer ${place.name}` })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await pick(page, page.getByLabel('Premier jour'), `${year}-07-02`)
  await expect(page.getByText('Choisissez le 2 juillet ou une date plus tard.')).toBeVisible()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(page.getByRole('dialog', { name: /Enregistrer/ })).toHaveCount(0)
  await pick(page, page.getByLabel('Dernier jour'), `${year}-08-31`)
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('main').getByRole('status')).toHaveText(`« ${name} » est enregistrée.`)
  await expect(page.getByText(`2 juillet au 31 août ${year}`)).toBeVisible()

  await page.getByRole('button', { name: 'Supprimer' }).click()
  await page.getByRole('dialog', { name: `Supprimer « ${name} » ?` }).getByRole('button', { name: 'Supprimer' }).click()
  await expect(page).toHaveURL('/promotions')
  await expect(page.getByRole('main').getByRole('status')).toHaveText(`« ${name} » est supprimée.`)
  await expect(page.getByText(name, { exact: true })).toHaveCount(0)
  expect(problems).toEqual([])
})

test('a name already used the same day comes back to the form, on the right field', async ({ page }) => {
  const taken = await create({ first_day: inDays(1), last_day: inDays(20) })
  const other = await create({ first_day: inDays(1), last_day: inDays(20) })
  await open(page, `/promotions/${other.id}/modifier`)
  await page.getByLabel('Nom').fill(taken.name.toUpperCase())
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Une promotion porte déjà ce nom et commence le même jour.')).toBeVisible()
  await expect(page.getByLabel('Nom')).toBeFocused()
})

test('an admin moves the end of a running promotion, then stops it for good', async ({ page }) => {
  test.setTimeout(90_000)
  watch(page)
  const { id, name } = await create({ first_day: inDays(0), last_day: inDays(30) })
  await open(page, `/promotions/${id}`)
  await expect(page.getByText('Encore 30 jours')).toBeVisible()
  await page.getByRole('button', { name: 'Changer la date de fin' }).click()
  const move = page.getByRole('dialog', { name: 'Changer la date de fin' })
  await expect(move.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  await pick(page, move.getByLabel('Dernier jour'), inDays(400))
  await expect(move).toContainText(`passeront en brouillon le ${dayLabel(inDays(408))}.`)
  await layoutHolds(page, 'promo-fin')
  await move.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('main').getByRole('status')).toHaveText(`La promotion se termine maintenant le ${fullDayLabel(inDays(400))}.`)
  await expect(page.getByText('Encore 400 jours')).toBeVisible()
  await layoutHolds(page, 'promo-en-cours')

  await page.getByRole('button', { name: 'Arrêter' }).click()
  const stop = page.getByRole('dialog', { name: `Arrêter « ${name} » ?` })
  await expect(stop).toContainText(`jusqu’au ${dayLabel(inDays(7))}. Aucune annonce ne passera en brouillon.`)
  await expect(stop).toContainText('Chaque agent sera prévenu par e-mail aujourd’hui, puis les')
  await layoutHolds(page, 'promo-arreter')
  await stop.getByRole('button', { name: 'Arrêter la promotion' }).click()
  await expect(page.getByText(`Arrêtée le ${fullDayLabel(inDays(0))}`)).toBeVisible()
  await expect(page.getByRole('main').getByRole('status')).toBeFocused()
  await expect(page.getByRole('button', { name: 'Arrêter' })).toHaveCount(0)
  await layoutHolds(page, 'promo-arretee')
  expect(problems).toEqual([])
})

test('says when a colleague was faster', async ({ page }) => {
  const { id } = await create({ first_day: inDays(0), last_day: inDays(30) })
  await open(page, `/promotions/${id}`)
  await page.getByRole('button', { name: 'Arrêter' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect((await askLaravel(`/admin/promotions/${id}/stop`, entry!.admin.token, {})).status).toBe(200)
  await page.getByRole('dialog').getByRole('button', { name: 'Arrêter la promotion' }).click()

  await expect(page.getByText('Cette promotion vient de changer. Voici son état actuel.')).toBeFocused()
  await expect(page.getByText('Terminée')).toBeVisible()
})

const plan = { id: '1', name: 'Agent Pro' }
const everyone = { neighbourhoods: [], registeredFrom: null, registeredUntil: null }
const schedule = { lastDay: '2027-06-30', reminders: ['2027-06-24', '2027-07-01', '2027-07-05', '2027-07-07'], onlineUntil: '2027-07-07', comesDownOn: '2027-07-08' }
const running = { id: '11111111-1111-4111-8111-111111111111', name: 'Offre de lancement', status: 'running', plan, group: everyone, firstDay: '2027-01-15', lastDay: '2027-06-30', daysLeft: 119, schedule, agents: 238, stoppedOn: null, createdBy: 'Clarisse', createdOn: '2027-01-12', impact: { done: false, agents: 57, listings: 143 }, ifStopped: { ...schedule, lastDay: '2027-03-03', reminders: ['2027-03-03', '2027-03-08', '2027-03-10'], onlineUntil: '2027-03-10', comesDownOn: '2027-03-11', agents: 57, listings: 143 }, freeListings: 2 }

test('shows the list, the numbers and the result of a big promotion', async ({ page }) => {
  watch(page)
  await open(page, '/')
  let current: object = running
  const others = [
    { ...running, id: '2', name: 'Rentrée à Makepe', status: 'scheduled', group: { neighbourhoods: [plan, plan, plan], registeredFrom: '2026-11-02', registeredUntil: '2026-12-01' }, firstDay: '2027-09-01', lastDay: '2027-09-30', agents: 64 },
    { ...running, id: '3', name: 'Une promotion avec un nom vraiment très long pour vérifier que rien ne dépasse de la carte sur téléphone', status: 'ended' },
  ]
  await page.route('**/api/promotions?*', route => route.fulfill({ json: { promotions: [running, ...others], page: 1, lastPage: 2 } }))
  await page.route(`**/api/promotions/${running.id}`, route => route.fulfill({ json: current }))
  await page.getByRole('link', { name: 'Promotions' }).click()
  await expect(page.getByRole('row', { name: /Rentrée à Makepe/ })).toContainText('64 agents aujourd’hui')
  await expect(page.getByRole('row', { name: /Offre de lancement/ })).toContainText('15 janvier au 30 juin 2027')
  await expect(page.getByText('Page 1 sur 2')).toBeVisible()
  await layoutHolds(page, 'promo-liste')

  await page.getByRole('link', { name: 'Voir « Offre de lancement »' }).click()
  await expect(page.getByText('Encore 119 jours')).toBeVisible()
  await expect(page.getByText('Premier rappel, puis les 1er, 5 et 7 juillet.')).toBeVisible()
  await layoutHolds(page, 'promo-fiche')
  await page.getByRole('button', { name: 'Arrêter' }).click()
  await expect(page.getByRole('dialog')).toContainText('Les 238 agents garderont Agent Pro jusqu’au 10 mars. Ensuite, 143 annonces de 57 agents passeront en brouillon.')
  await expect(page.getByRole('dialog')).toContainText('aujourd’hui, puis les 8 et 10 mars.')
  await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click()

  current = { ...running, status: 'ended', daysLeft: null, impact: { done: true, agents: 57, listings: 143 }, ifStopped: null }
  await page.getByRole('main').getByRole('link', { name: 'Promotions' }).click()
  await page.getByRole('link', { name: 'Voir « Offre de lancement »' }).click()
  await expect(page.getByText('238 agents l’ont reçue. 143 annonces de 57 agents sont passées en brouillon le 8 juillet.')).toBeVisible()
  await layoutHolds(page, 'promo-terminee')
  expect(problems).toEqual([])
})

test('shows an empty and a broken list, and puts a switch back when saving fails', async ({ page }) => {
  await open(page, '/')
  await page.route('**/api/promotions?*', route => route.fulfill({ json: { promotions: [], page: 1, lastPage: 1 } }))
  await page.getByRole('link', { name: 'Promotions' }).click()
  await expect(page.getByRole('heading', { name: 'Aucune promotion' })).toBeVisible()
  await layoutHolds(page, 'promo-vide')

  const referral = page.getByRole('switch', { name: 'Parrainage' })
  await expect(referral).toBeChecked()
  await page.route('**/api/offers/*', route => route.fulfill({ status: 502, json: {} }))
  await referral.click()
  await expect(page.getByRole('alert')).toContainText('Le service est momentanément indisponible.')
  await expect(referral).toBeChecked()
  await page.unroute('**/api/offers/*')
  await page.route('**/api/offers/*', route => route.fulfill({ json: { isOn: false, offSince: '2027-03-03' } }))
  await referral.click()
  await expect(page.getByText('Désactivé depuis le 3 mars 2027')).toBeVisible()
  await expect(referral).not.toBeChecked()

  await page.goto('/')
  await page.waitForLoadState('networkidle')
  await page.unroute('**/api/promotions?*')
  await page.route('**/api/promotions?*', route => route.fulfill({ status: 502, json: {} }))
  await page.getByRole('link', { name: 'Promotions' }).click()
  await expect(page.getByText('La liste ne s’ouvre pas.')).toBeVisible()
  await layoutHolds(page, 'promo-panne')
})
