import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sealSession, unsealSession, type H3Event } from 'h3'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { fetch, setup, useTestContext } from '@nuxt/test-utils/e2e'
import type { AccountSnapshot, SignInStep } from '../../shared/types/account'
import { artisan, askLaravel, becomeSuperadmin, confirmEmailOf, makeAdmin, PASSWORD, Phone, signUp, turnOnProtection, type Person } from '../admins'
import { canPublish, emptyQueue, PICTURES, sendIdentity } from '../identities'
import { mailsTo } from '../mailpit'
import { inDays, promotionBody, quietNeighbourhood, removePromotions } from '../promotions'
import { useProductionEnv } from './production-env'
import { startUpstreamProxy } from './upstream-proxy'

const PORT = 3134
const SITE_ORIGIN = useProductionEnv(PORT)
const upstream = await startUpstreamProxy(process.env.LARAVEL_URL ?? 'http://localhost:8000')
process.env.NUXT_API_BASE = upstream.url
process.env.NUXT_SESSION_HOURS = '2'

const SESSION = '__Host-drym_admin_session'
const TWO_HOURS = 7200
const SANCTUM_TOKEN = /\d+\|\w{40,}/

function act(path: string, body: unknown = {}, cookie = ''): Promise<Response> {
  return fetch(path, { method: 'POST', headers: { 'origin': SITE_ORIGIN, 'content-type': 'application/json', cookie }, body: JSON.stringify(body) })
}

const setCookie = (response: Response): string | undefined => response.headers.getSetCookie().find(cookie => cookie.startsWith(`${SESSION}=`))
const cookieOf = (response: Response): string => setCookie(response)!.split(';')[0]!
const sealConfig = () => ({ name: SESSION, password: process.env.NUXT_SESSION_PASSWORD!, maxAge: TWO_HOURS })
const signIn = (person: Person): Promise<Response> => act('/api/auth/login', { email: person.email, password: PASSWORD })
const page = (path: string, cookie = ''): Promise<Response> => fetch(path, { headers: { cookie }, redirect: 'manual' })

async function sealed(token: string, step: SignInStep, createdAt = Date.now()): Promise<string> {
  const session = { id: randomUUID(), createdAt, data: { token, account: { firstName: 'Clarisse', step } } }
  return `${SESSION}=${await sealSession({ context: { sessions: { [SESSION]: session } } } as unknown as H3Event, sealConfig())}`
}

async function opened(cookie: string): Promise<{ token: string, account: AccountSnapshot }> {
  return (await unsealSession({} as H3Event, sealConfig(), decodeURIComponent(cookie.slice(SESSION.length + 1)))).data as { token: string, account: AccountSnapshot }
}

function startBuiltServer(env: Record<string, string | undefined>): Promise<{ started: boolean, stderr: string }> {
  const entry = resolve(useTestContext().nuxt!.options.nitro.output!.dir!, 'server/index.mjs')
  const child = spawn(process.execPath, [entry], { env: Object.fromEntries(Object.entries({ ...process.env, PORT: '3139', ...env }).filter(([, value]) => value !== undefined)) })
  let stderr = ''
  child.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString()
  })
  return new Promise((done) => {
    const timer = setTimeout(() => {
      child.kill()
      done({ started: true, stderr })
    }, 5000)
    child.on('exit', () => {
      clearTimeout(timer)
      done({ started: false, stderr })
    })
  })
}

describe('the admin app’s server', async () => {
  await setup({ rootDir: fileURLToPath(new URL('../..', import.meta.url)), server: true, port: PORT })

  let superadmin: Person
  let superadminPhone: Phone
  let admin: Person
  let adminPhone: Phone
  let revoke: (() => void) | undefined

  beforeAll(async () => {
    superadmin = await signUp('Clarisse')
    revoke = await becomeSuperadmin(superadmin)
    superadminPhone = await turnOnProtection(superadmin.token)
    admin = await signUp('Didier')
    await makeAdmin(admin, superadmin)
    adminPhone = await turnOnProtection(admin.token)
  })
  afterEach(() => upstream.reset())
  afterAll(async () => {
    removePromotions()
    await emptyQueue(admin).finally(() => revoke?.())
    await upstream.close()
  })

  it.each(['renter', 'agent'] as const)('refuses a %s, gives no cookie, and closes the token it just got', async (role) => {
    const person = await signUp('Paul', role)
    const answer = await signIn(person)

    expect(answer.status).toBe(403)
    expect((await answer.json()).data.code).toBe('NOT_ADMIN')
    expect(setCookie(answer)).toBeUndefined()
    const used = upstream.seen('/api/v1/auth/logout').at(-1)!.headers.authorization!.replace('Bearer ', '')
    expect(used).toMatch(SANCTUM_TOKEN)
    expect((await askLaravel('/auth/me', used)).status).toBe(401)
  })

  it('lets an admin and the superadmin enter, only after their code', async () => {
    for (const [person, phone] of [[admin, adminPhone], [superadmin, superadminPhone]] as const) {
      const first = await signIn(person)
      expect(first.status).toBe(200)
      expect((await first.clone().json()).account.step).toBe('code')
      expect(await first.text()).not.toMatch(SANCTUM_TOKEN)
      const waiting = cookieOf(first)
      expect((await page('/', waiting)).headers.get('location')).toBe('/connexion/code')

      const second = await act('/api/auth/two-factor/challenge', { code: await phone.code() }, waiting)
      expect(second.status).toBe(200)
      const inside = cookieOf(second)
      const home = await page('/', inside)
      expect(home.status).toBe(200)
      const html = await home.text()
      expect(html).toContain('Identités à vérifier')
      expect(html).not.toMatch(SANCTUM_TOKEN)
      expect((await askLaravel('/admin/verifications', (await opened(inside)).token)).status).toBe(200)
    }
  })

  it('says when an admin has not confirmed their email address, and closes the token', async () => {
    const person = await signUp('Paul')
    artisan('tinker', '--execute', `App\\Models\\User::where("email", "${person.email}")->sole()->assignRole("admin");`)
    const answer = await signIn(person)

    expect(answer.status).toBe(403)
    expect((await answer.json()).data.code).toBe('EMAIL_VERIFICATION_REQUIRED')
    expect(setCookie(answer)).toBeUndefined()
    expect(upstream.seen('/api/v1/auth/logout')).toHaveLength(1)
  })

  it('keeps the session waiting after a wrong code, with Laravel’s French message', async () => {
    const cookie = cookieOf(await signIn(admin))
    const answer = await act('/api/auth/two-factor/challenge', { code: 'abcdef' }, cookie)

    expect(answer.status).toBe(422)
    expect((await answer.json()).data.errors.code[0]).toContain('Ce code n’est pas le bon')
    expect((await page('/', cookie)).headers.get('location')).toBe('/connexion/code')
  })

  it('turns the protection on: a scannable image, then eight codes once, then the app', async () => {
    const newcomer = await signUp('Grâce')
    await makeAdmin(newcomer, superadmin)
    const first = await signIn(newcomer)
    const cookie = cookieOf(first)
    expect((await first.json()).account.step).toBe('setup')
    expect((await page('/', cookie)).headers.get('location')).toBe('/connexion/activer')

    const { setup: given } = await (await act('/api/auth/two-factor', {}, cookie)).json()
    expect(Buffer.from(given.qrCode.split(',')[1], 'base64').toString()).toContain('<svg')
    const done = await act('/api/auth/two-factor/confirm', { code: await new Phone(given.key).code() }, cookie)
    expect((await done.clone().json()).recoveryCodes).toHaveLength(8)
    expect((await page('/', cookieOf(done))).status).toBe(200)

    const again = cookieOf(await signIn(newcomer))
    const recovered = await act('/api/auth/two-factor/challenge', { recovery_code: (await done.json()).recoveryCodes[0] }, again)
    expect(recovered.status).toBe(200)
  })

  it('sends a session that wrongly thinks it must set up to the code page', async () => {
    const { token } = await opened(cookieOf(await signIn(admin)))
    const answer = await act('/api/auth/two-factor', {}, await sealed(token, 'setup'))

    expect((await answer.json()).account.step).toBe('code')
  })

  it('answers a wrong password with Laravel’s message, and starts no session', async () => {
    const answer = await act('/api/auth/login', { email: admin.email, password: 'pas-le-bon' })

    expect(answer.status).toBe(422)
    expect(setCookie(answer)).toBeUndefined()
  })

  it('starts no session when Laravel can’t say whether the protection is on', async () => {
    upstream.fail('/api/v1/auth/two-factor', 'error-500')
    const answer = await signIn(admin)

    expect(answer.status).toBe(502)
    expect(setCookie(answer)).toBeUndefined()
    expect(upstream.seen('/api/v1/auth/logout')).toHaveLength(1)
  })

  it('passes on how long to wait after too many tries', async () => {
    const cookie = cookieOf(await signIn(admin))
    upstream.fail('/api/v1/auth/two-factor/challenge', 'throttled')
    const answer = await act('/api/auth/two-factor/challenge', { code: '123456' }, cookie)

    expect(answer.status).toBe(429)
    expect((await answer.json()).data.retry_after).toBe('17')
  })

  it('seals the session in a cookie no script and no other site can use', async () => {
    const cookie = setCookie(await signIn(admin))!

    expect(cookie).not.toContain('|')
    expect(cookie.split('; ').slice(1).filter(part => !part.startsWith('Expires=')).sort()).toEqual(['HttpOnly', 'Path=/', 'SameSite=Lax', 'Secure'])
  })

  it('ends the session after its set time, counted from the password', async () => {
    const { token } = await opened(cookieOf(await signIn(admin)))
    const age = (seconds: number) => sealed(token, 'done', Date.now() - seconds * 1000)

    expect((await page('/', await age(TWO_HOURS - 60))).status).toBe(200)
    expect((await page('/', await age(TWO_HOURS + 60))).headers.get('location')).toBe('/connexion')

    const later = await act('/api/auth/two-factor', {}, await sealed(token, 'setup', Date.now() - (TWO_HOURS - 60) * 1000))
    const moved = await unsealSession({} as H3Event, sealConfig(), decodeURIComponent(cookieOf(later).slice(SESSION.length + 1)))
    expect(Date.now() - moved.createdAt).toBeGreaterThan((TWO_HOURS - 120) * 1000)
  })

  it('opens nothing to a visitor without a session, or with a forged one', async () => {
    for (const cookie of ['', `${SESSION}=garbage`]) {
      expect((await page('/', cookie)).headers.get('location')).toBe('/connexion')
      expect((await fetch('/api/auth/account', { headers: { cookie } })).status).toBe(401)
      expect((await act('/api/auth/two-factor/challenge', { code: '123456' }, cookie)).status).toBe(401)
    }
  })

  it('signs out, and Laravel no longer accepts the token', async () => {
    const cookie = cookieOf(await signIn(admin))
    const { token } = await opened(cookie)
    expect((await askLaravel('/auth/me', token)).status).toBe(200)
    const answer = await act('/api/auth/logout', {}, cookie)

    expect(await answer.json()).toEqual({ sessionLeftOpen: false })
    expect(setCookie(answer)).toContain('Max-Age=0')
    expect((await askLaravel('/auth/me', token)).status).toBe(401)
  })

  it('ends the session of someone who is no longer an admin, or was reset', async () => {
    const person = await signUp('Paul')
    const notAdmin = await fetch('/api/auth/account', { headers: { cookie: await sealed(person.token, 'done') } })
    expect(notAdmin.status).toBe(401)
    expect(setCookie(notAdmin)).toContain('Max-Age=0')

    const colleague = await signUp('Luc')
    await makeAdmin(colleague, superadmin)
    await turnOnProtection(colleague.token)
    const cookie = await sealed(colleague.token, 'done')
    expect((await fetch('/api/auth/account', { headers: { cookie } })).status).toBe(200)
    artisan('two-factor:reset', colleague.email)
    expect((await fetch('/api/auth/account', { headers: { cookie } })).status).toBe(401)
  })

  it.each([
    ['from another site', { 'origin': 'https://evil.example', 'content-type': 'application/json' }, 403],
    ['as a plain form', { 'origin': SITE_ORIGIN, 'content-type': 'application/x-www-form-urlencoded' }, 415],
  ])('refuses a sign-in sent %s', async (_how, headers, status) => {
    expect((await fetch('/api/auth/login', { method: 'POST', headers, body: '{}' })).status).toBe(status)
    expect(upstream.count()).toBe(0)
  })

  it('keeps every answer out of caches and search engines', async () => {
    for (const path of ['/connexion', '/api/auth/account']) {
      const { headers } = await page(path)
      expect(headers.get('cache-control'), path).toBe('private, no-store')
      expect(headers.get('x-robots-tag'), path).toBe('noindex, nofollow')
    }
  })

  describe('identity checks', () => {
    const number = () => `E2E-${randomUUID()}`
    const get = (path: string, cookie: string): Promise<Response> => fetch(`/api/verifications${path}`, { headers: { cookie } })
    const inside = () => sealed(admin.token, 'done')
    const member = async (name: string, role: 'renter' | 'agent' = 'renter'): Promise<Person> => {
      const person = await signUp(name, role)
      await confirmEmailOf(person)
      return person
    }
    const everyone = async (cookie: string) => {
      const people: { id: string }[] = []
      for (let current = 1, last = 1; current <= last; current++) {
        const queue = await (await get(`?page=${current}`, cookie)).json()
        people.push(...queue.people)
        last = queue.lastPage
      }
      return people
    }

    it('gives nothing without the second step, and doesn’t even ask Laravel', async () => {
      const id = randomUUID()
      const waiting = await sealed(admin.token, 'code')
      for (const path of ['', `/${id}`, `/${id}/recto`, `/${id}/verso`, `/${id}/photo`]) {
        expect((await get(path, '')).status, path).toBe(401)
        expect((await get(path, waiting)).status, path).toBe(403)
      }
      expect((await act(`/api/verifications/${id}/review`, { decision: 'approve' })).status).toBe(401)
      expect((await act(`/api/verifications/${id}/review`, { decision: 'approve' }, waiting)).status).toBe(403)
      expect(upstream.count()).toBe(0)
    })

    it('lists who is waiting, the longest first, with only what the screen shows', async () => {
      const [first, second] = [await member('Jean', 'agent'), await member('Aïcha')]
      const ids = [await sendIdentity(first, 'cni', number()), await sendIdentity(second, 'passport', number())]
      const people = await everyone(await inside())

      expect(people.map(person => person.id).filter(id => ids.includes(id))).toEqual(ids)
      expect(people.find(person => person.id === ids[0])).toEqual({ id: ids[0], firstName: 'Jean', lastName: 'Test', isAgent: true, agencyName: 'Agence Test', document: 'cni', attempt: 1, sentAt: expect.any(String) })
    })

    it('gives one request and its documents, exactly as they were sent and never cached', async () => {
      const id = await sendIdentity(await member('Jean', 'agent'), 'cni', number())
      const cookie = await inside()

      expect(await (await get(`/${id}`, cookie)).json()).toMatchObject({ id, status: 'pending', files: ['recto', 'verso', 'photo'], isLastAttempt: false, retryHours: 24, reviewer: null, agent: { agencyName: 'Agence Test', proposals: ['Odza'] } })
      for (const file of ['recto', 'verso', 'photo'] as const) {
        const answer = await get(`/${id}/${file}`, cookie)
        expect(answer.headers.get('content-type'), file).toBe('image/png')
        expect(answer.headers.get('cache-control'), file).toBe('private, no-store')
        expect(answer.headers.get('x-content-type-options'), file).toBe('nosniff')
        expect(Buffer.from(await answer.arrayBuffer()).equals(PICTURES[file]), file).toBe(true)
      }
    })

    it('refuses a file that only claims to be a picture', async () => {
      const id = await sendIdentity(await member('Aïcha'), 'passport', number())
      upstream.fail(`/api/v1/admin/verifications/${id}/document`, 'fake-image')
      const answer = await get(`/${id}/recto`, await inside())

      expect(answer.status).toBe(415)
      expect(await answer.text()).not.toContain('alert(1)')
    })

    it.each(['/pas-un-identifiant', '/..%2Fusers', `/${randomUUID()}/passeport`, '/..%2Fusers/recto'])('answers 404 to %s without asking Laravel', async (path) => {
      expect((await get(path, await inside())).status).toBe(404)
      expect(upstream.count()).toBe(0)
    })

    it('ends the session when a document is refused because the account is suspended', async () => {
      const id = randomUUID()
      upstream.fail(`/api/v1/admin/verifications/${id}/document`, 'suspended')
      const answer = await get(`/${id}/recto`, await inside())

      expect(answer.status).toBe(403)
      expect(setCookie(answer)).toContain('Max-Age=0')
    })

    it('gives nothing to someone who is not an admin', async () => {
      const renter = await member('Aïcha')
      const id = await sendIdentity(renter, 'passport', number())
      const cookie = await sealed(renter.token, 'done')

      for (const path of ['', `/${id}`, `/${id}/recto`]) {
        expect((await get(path, cookie)).status, path).toBe(403)
      }
    })

    it('approves, once, and the agent can then publish', async () => {
      const person = await member('Jean', 'agent')
      const id = await sendIdentity(person, 'cni', number())
      expect(await canPublish(person)).toBe(false)
      const cookie = await inside()
      const path = `/api/verifications/${id}/review`

      expect((await act(path, { decision: 'approve', reason: 'ignoré' }, cookie)).status).toBe(200)
      expect(JSON.parse(upstream.seen(`/api/v1/admin/verifications/${id}/review`)[0]!.body)).toEqual({ decision: 'approve' })
      expect(await canPublish(person)).toBe(true)
      const again = await act(path, { decision: 'reject', reason: 'Trop tard' }, cookie)
      expect((await again.json()).data.code).toBe('VERIFICATION_NOT_PENDING')
      expect(await (await get(`/${id}`, cookie)).json()).toMatchObject({ status: 'approved', reviewer: 'Didier Test' })
    })

    it('refuses with a message the person receives word for word', async () => {
      const person = await member('Aïcha')
      const id = await sendIdentity(person, 'passport', number())
      const cookie = await inside()
      const path = `/api/verifications/${id}/review`
      const reason = 'Le nom n’est pas le vôtre : « Mbarga ». Envoyez votre passeport.'

      expect((await act(path, { decision: 'reject', reason: '   ' }, cookie)).status).toBe(422)
      expect((await act(path, { decision: 'reject', reason: 'a'.repeat(1001) }, cookie)).status).toBe(422)
      expect((await act(path, { decision: 'peut-être' }, cookie)).status).toBe(400)
      expect((await act(path, { decision: 'reject', reason }, cookie)).status).toBe(200)
      await expect.poll(async () => (await mailsTo(person.email)).some(mail => mail.replaceAll(/\s+/g, ' ').includes(reason)), { timeout: 10_000 }).toBe(true)
    })

    it('says when the document already belongs to a verified account', async () => {
      const same = number()
      const [first, second] = [await sendIdentity(await member('Aïcha'), 'passport', same), await sendIdentity(await member('Paul'), 'passport', same)]
      const cookie = await inside()

      expect((await act(`/api/verifications/${first}/review`, { decision: 'approve' }, cookie)).status).toBe(200)
      const answer = await act(`/api/verifications/${second}/review`, { decision: 'approve' }, cookie)
      expect((await answer.json()).data.code).toBe('DOCUMENT_ALREADY_USED')
    })
  })

  describe('promotions', () => {
    const inside = () => sealed(admin.token, 'done')
    const send = (method: string, path: string, body: unknown, cookie: string): Promise<Response> => fetch(path, { method, headers: { 'origin': SITE_ORIGIN, 'content-type': 'application/json', cookie }, body: JSON.stringify(body) })
    const read = (path: string, cookie: string): Promise<Response> => fetch(path, { headers: { cookie } })
    const ROUTES: [string, string][] = [
      ['GET', ''], ['GET', '/options'], ['POST', ''], ['POST', '/preview'], ['GET', '/:id'], ['PUT', '/:id'], ['DELETE', '/:id'], ['PUT', '/:id/last-day'], ['POST', '/:id/stop'],
    ]

    it('gives and changes nothing without the second step, and doesn’t even ask Laravel', async () => {
      const waiting = await sealed(admin.token, 'code')
      const every = [...ROUTES.map(([method, path]) => [method, `/api/promotions${path.replace(':id', randomUUID())}`] as const), ['GET', '/api/offers'] as const, ['PATCH', `/api/offers/${randomUUID()}`] as const]
      for (const [method, path] of every) {
        for (const [cookie, status] of [['', 401], [waiting, 403]] as const) {
          const answer = method === 'GET' ? await read(path, cookie) : await send(method, path, { isOn: false }, cookie)
          expect(answer.status, `${method} ${path}`).toBe(status)
        }
      }
      expect(upstream.count()).toBe(0)
    })

    it('answers 404 to an id that is not one, without asking Laravel', async () => {
      const cookie = await inside()
      for (const [method, path] of ROUTES.filter(([, route]) => route.includes(':id'))) {
        const target = `/api/promotions${path.replace(':id', '..%2Fusers')}`
        expect((method === 'GET' ? await read(target, cookie) : await send(method, target, {}, cookie)).status, `${method} ${path}`).toBe(404)
      }
      expect((await send('PATCH', '/api/offers/..%2Fusers', { isOn: true }, cookie)).status).toBe(404)
      expect(upstream.count()).toBe(0)
    })

    it('refuses someone who is not an admin', async () => {
      const cookie = await sealed((await signUp('Paul', 'agent')).token, 'done')

      expect((await read('/api/promotions', cookie)).status).toBe(403)
      expect((await send('POST', '/api/promotions', promotionBody(await quietNeighbourhood(admin)), cookie)).status).toBe(403)
    })

    it('creates, changes and deletes a planned promotion, and passes on only the form’s own fields', async () => {
      const cookie = await inside()
      const place = await quietNeighbourhood(admin)
      const body = promotionBody(place, { first_day: inDays(40), last_day: inDays(80) })
      const created = await send('POST', '/api/promotions', { ...body, is_active: false, slug: 'x' }, cookie)
      expect(created.status).toBe(200)
      expect(Object.keys(JSON.parse(upstream.seen('/api/v1/admin/promotions').at(-1)!.body)).sort()).toEqual(Object.keys(body).sort())
      const { id, ...promotion } = await created.json()
      expect(promotion).toMatchObject({ name: body.name, status: 'scheduled', firstDay: inDays(40), lastDay: inDays(80), agents: 0, createdBy: 'Didier', group: { neighbourhoods: [place] }, impact: null, ifStopped: null, freeListings: 2 })
      expect((await (await read('/api/promotions', cookie)).json()).promotions.map((one: { id: string }) => one.id)).toContain(id)

      const twice = await send('POST', '/api/promotions', body, cookie)
      expect(twice.status).toBe(422)
      expect((await twice.json()).data.errors.name).toEqual(['Une promotion porte déjà ce nom et commence le même jour.'])

      expect((await (await send('PUT', `/api/promotions/${id}`, { ...body, last_day: inDays(90) }, cookie)).json()).lastDay).toBe(inDays(90))
      expect((await (await send('POST', `/api/promotions/${id}/stop`, {}, cookie)).json()).data.code).toBe('PROMOTION_NOT_RUNNING')
      expect((await send('DELETE', `/api/promotions/${id}`, {}, cookie)).status).toBe(200)
      expect((await read(`/api/promotions/${id}`, cookie)).status).toBe(404)
    })

    it('moves the last day of a running promotion, then stops it', async () => {
      const cookie = await inside()
      const body = promotionBody(await quietNeighbourhood(admin), { first_day: inDays(0), last_day: inDays(30) })
      const { id } = await (await send('POST', '/api/promotions', body, cookie)).json()

      const longer = await send('PUT', `/api/promotions/${id}/last-day`, { last_day: inDays(45), name: 'Autre' }, cookie)
      expect(JSON.parse(upstream.seen(`/api/v1/admin/promotions/${id}/last-day`)[0]!.body)).toEqual({ last_day: inDays(45) })
      expect(await longer.json()).toMatchObject({ name: body.name, status: 'running', daysLeft: 45, lastDay: inDays(45), impact: { done: false, agents: 0, listings: 0 }, ifStopped: { agents: 0, listings: 0 } })
      expect((await (await send('DELETE', `/api/promotions/${id}`, {}, cookie)).json()).data.code).toBe('PROMOTION_STARTED')
      expect(await (await send('POST', `/api/promotions/${id}/stop`, {}, cookie)).json()).toMatchObject({ status: 'ended', stoppedOn: inDays(0), daysLeft: null })
    })

    it('counts the agents and gives the dates without creating anything', async () => {
      const cookie = await inside()
      const place = await quietNeighbourhood(admin)
      const preview = await (await send('POST', '/api/promotions/preview', { first_day: '2027-01-15', last_day: '2027-06-30', neighbourhoods: [place.id] }, cookie)).json()

      expect(preview).toEqual({ agents: 0, allAgents: expect.any(Number), freeListings: 2, schedule: { lastDay: '2027-06-30', reminders: ['2027-06-24', '2027-07-01', '2027-07-05', '2027-07-07'], onlineUntil: '2027-07-07', comesDownOn: '2027-07-08' } })
      expect(preview.allAgents).toBeGreaterThan(0)
    })

    it('offers only paid agent plans and neighbourhoods', async () => {
      const { plans, neighbourhoods, today } = await (await read('/api/promotions/options', await inside())).json()

      expect(plans.map((plan: { name: string }) => plan.name)).toEqual(['Agent Pro'])
      expect(neighbourhoods.map((place: { name: string }) => place.name)).toEqual(expect.arrayContaining(['Akwa']))
      expect(neighbourhoods.map((place: { name: string }) => place.name)).not.toContain('Douala')
      expect(today).toBe(inDays(0))
    })

    it('turns an automatic offer off and on, and nothing else about it', async () => {
      const cookie = await inside()
      const offers = await (await read('/api/offers', cookie)).json()
      expect(offers.map((offer: { kind: string }) => offer.kind)).toEqual(['signup_trial', 'action_earned', 'referral'])
      const { id, isOn } = offers[2]
      const path = `/api/offers/${id}`
      expect((await send('PATCH', path, { isOn: 'non' }, cookie)).status).toBe(400)
      expect(upstream.seen(`/api/v1/admin/campaigns/${id}`)).toHaveLength(0)
      try {
        expect(await (await send('PATCH', path, { isOn: false, config: { days: 3650 } }, cookie)).json()).toMatchObject({ isOn: false })
        expect(JSON.parse(upstream.seen(`/api/v1/admin/campaigns/${id}`)[0]!.body)).toEqual({ is_active: false })
      } finally {
        await send('PATCH', path, { isOn }, cookie)
      }
      expect((await (await read('/api/offers', cookie)).json())[2]).toEqual(offers[2])
    })
  })

  it.each([
    ['NUXT_SESSION_PASSWORD', undefined], ['NUXT_SESSION_PASSWORD', 'short'], ['NUXT_SITE_ORIGIN', undefined],
    ['NUXT_SITE_ORIGIN', 'http://localhost:3001'], ['NUXT_SITE_ORIGIN', 'https://admin.example.com/'], ['NUXT_SESSION_HOURS', '0'], ['NUXT_SESSION_HOURS', '720'], ['NUXT_PUBLIC_LATE_AFTER_DAYS', 'deux'],
  ])('refuses to start in production with %s set to %s', async (name, value) => {
    const { started, stderr } = await startBuiltServer({ [name]: value })

    expect(started).toBe(false)
    expect(stderr).toContain(name)
  })
})
