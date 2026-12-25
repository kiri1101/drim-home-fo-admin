import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sealSession, unsealSession, type H3Event } from 'h3'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { fetch, setup, useTestContext } from '@nuxt/test-utils/e2e'
import type { AccountSnapshot, SignInStep } from '../../shared/types/account'
import { artisan, askLaravel, becomeSuperadmin, makeAdmin, PASSWORD, Phone, signUp, turnOnProtection, type Person } from '../admins'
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

describe('signing in to the admin app', async () => {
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
    revoke?.()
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

  it.each([
    ['NUXT_SESSION_PASSWORD', undefined], ['NUXT_SESSION_PASSWORD', 'short'], ['NUXT_SITE_ORIGIN', undefined],
    ['NUXT_SITE_ORIGIN', 'http://localhost:3001'], ['NUXT_SITE_ORIGIN', 'https://admin.example.com/'], ['NUXT_SESSION_HOURS', '0'], ['NUXT_SESSION_HOURS', '720'],
  ])('refuses to start in production with %s set to %s', async (name, value) => {
    const { started, stderr } = await startBuiltServer({ [name]: value })

    expect(started).toBe(false)
    expect(stderr).toContain(name)
  })
})
