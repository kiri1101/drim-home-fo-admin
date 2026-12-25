import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { followMailedLink, linksMailedTo } from './mailpit'

export const LARAVEL = `${process.env.LARAVEL_URL ?? 'http://localhost:8000'}/api/v1`
export const PASSWORD = 'motdepasse-e2e-2026'
const STEP_MS = 30_000
const [command, ...prefix] = (process.env.BACKEND_ARTISAN ?? 'docker compose exec -T app php artisan').split(' ')
const cwd = resolve(process.env.BACKEND_DIR ?? '../drim-home')

export interface Person { id: string, email: string, token: string }

export function artisan(...args: string[]): string {
  try {
    return execFileSync(command!, [...prefix, ...args, '--no-interaction'], { cwd, encoding: 'utf8', stdio: 'pipe' })
  } catch (cause) {
    const { stdout = '', stderr = '' } = cause as { stdout?: string, stderr?: string }
    throw new Error(`\`artisan ${args.join(' ')}\` failed in ${cwd} (README, Tests): ${stdout}${stderr}`, { cause })
  }
}

export function askLaravel(path: string, token?: string, body?: object, method = body ? 'POST' : 'GET'): Promise<Response> {
  return globalThis.fetch(`${LARAVEL}${path}`, {
    method,
    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'X-Device-Id': randomUUID(), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  })
}

export async function fromLaravel<T>(path: string, token?: string, body?: object): Promise<T> {
  const response = await askLaravel(path, token, body)
  if (!response.ok) {
    throw new Error(`Laravel answered ${response.status} to ${path}: ${await response.text()}`)
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}

export async function signUp(firstName: string, role: 'renter' | 'agent' = 'renter'): Promise<Person> {
  const email = `admin-e2e-${randomUUID()}@example.test`
  const agent = role === 'agent' ? { agency_name: 'Agence Test', zone_proposals: ['Odza'] } : {}
  const { token, data } = await fromLaravel<{ token: string, data: { id: string } }>(role === 'agent' ? '/auth/register/agent' : '/auth/register', undefined, { ...agent, first_name: firstName, last_name: 'Test', email, country_iso_code: 'CM', password: PASSWORD, password_confirmation: PASSWORD })
  return { id: data.id, email, token }
}

export async function confirmEmailOf(person: Person): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const link = (await linksMailedTo(person.email)).find(found => new URL(found).pathname.startsWith('/api/v1/auth/email/verify/'))
    if (link !== undefined) {
      await followMailedLink(link)
      return
    }
    await new Promise(done => setTimeout(done, 500))
  }
  throw new Error(`No confirmation email reached ${person.email}`)
}

function codeForStep(secret: string, step: number): string {
  const bits = [...secret.replaceAll(' ', '')].map(letter => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(letter).toString(2).padStart(5, '0')).join('')
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const digest = createHmac('sha1', Buffer.from((bits.match(/.{8}/g) ?? []).map(byte => Number.parseInt(byte, 2)))).update(counter).digest()
  const start = digest[digest.length - 1]! & 15
  return String((digest.readUInt32BE(start) & 0x7FFFFFFF) % 1_000_000).padStart(6, '0')
}

export class Phone {
  private lastStep = 0

  constructor(private readonly secret: string) {
    if (!/^[A-Z2-7]{4}/.test(secret)) {
      throw new Error('The authenticator key is empty: read it once the page shows it')
    }
  }

  async code(): Promise<string> {
    const step = Math.max(Math.floor(Date.now() / STEP_MS), this.lastStep + 1)
    const wait = (step - 1) * STEP_MS - Date.now()
    if (wait > 0) {
      await new Promise(done => setTimeout(done, wait + 200))
    }
    this.lastStep = step
    return codeForStep(this.secret, step)
  }
}

export async function turnOnProtection(token: string): Promise<Phone> {
  const { data } = await fromLaravel<{ data: { secret: string } }>('/auth/two-factor', token, {})
  const phone = new Phone(data.secret)
  await fromLaravel('/auth/two-factor/confirm', token, { code: await phone.code() })
  return phone
}

export async function becomeSuperadmin(person: Person): Promise<() => void> {
  await confirmEmailOf(person)
  artisan('superadmin:designate', person.email)
  return () => {
    try {
      artisan('superadmin:designate', person.email, '--revoke')
    } catch (cause) {
      throw new Error(`${person.email} is still superadmin. Run: superadmin:designate ${person.email} --revoke`, { cause })
    }
  }
}

export async function makeAdmin(person: Person, superadmin: Person): Promise<void> {
  await confirmEmailOf(person)
  const role = artisan('tinker', '--execute', 'echo App\\Models\\Role::where("name", "admin")->value("uuid");').trim()
  await fromLaravel(`/admin/users/${person.id}/roles`, superadmin.token, { role })
}
