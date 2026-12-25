import { clearSession, createError, deleteCookie, getCookie, unsealSession, useSession, type H3Event, type SessionConfig } from 'h3'
import type { AccountSnapshot, SignInStep } from '#shared/types/account'

export const ACCOUNT_SESSION_COOKIE = '__Host-drym_admin_session'

const COOKIE = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' } as const

interface AccountSessionData {
  token?: string
  account?: AccountSnapshot
}

function sessionConfig(event: H3Event): SessionConfig {
  const { sessionPassword, sessionHours } = useRuntimeConfig(event)
  return {
    name: ACCOUNT_SESSION_COOKIE,
    password: sessionPassword,
    maxAge: Number(sessionHours) * 3600,
    cookie: COOKIE,
    sessionHeader: false,
  }
}

async function readSession(event: H3Event): Promise<Required<AccountSessionData> | null> {
  const sealed = getCookie(event, ACCOUNT_SESSION_COOKIE)
  if (!sealed) {
    return null
  }
  try {
    const { token, account } = ((await unsealSession(event, sessionConfig(event), sealed)).data ?? {}) as AccountSessionData
    return token && account ? { token, account } : null
  } catch {
    return null
  }
}

export async function readAccount(event: H3Event): Promise<AccountSnapshot | null> {
  return (await readSession(event))?.account ?? null
}

export async function accountToken(event: H3Event, access: 'admin' | 'signing-in' = 'admin'): Promise<string> {
  const session = await readSession(event)
  if (session === null) {
    throw createError({ statusCode: 401, statusMessage: 'Signed out' })
  }
  if (access !== 'signing-in' && session.account.step !== 'done') {
    throw createError({ statusCode: 403, statusMessage: 'Second step missing', data: { code: 'SECOND_STEP_MISSING' } })
  }
  return session.token
}

export async function startAccountSession(event: H3Event, token: string, account: AccountSnapshot): Promise<AccountSnapshot> {
  const session = await useSession<AccountSessionData>(event, sessionConfig(event))
  event.context.sessions![ACCOUNT_SESSION_COOKIE]!.createdAt = Date.now()
  await session.update({ token, account })
  return account
}

export async function moveAccountTo(event: H3Event, step: SignInStep): Promise<AccountSnapshot> {
  const current = await readSession(event)
  if (current === null) {
    throw createError({ statusCode: 401, statusMessage: 'Signed out' })
  }
  const account = { ...current.account, step }
  const session = await useSession<AccountSessionData>(event, sessionConfig(event))
  await session.update({ account })
  return account
}

export async function endAccountSession(event: H3Event): Promise<void> {
  await clearSession(event, sessionConfig(event))
  deleteCookie(event, ACCOUNT_SESSION_COOKIE, COOKIE)
}
