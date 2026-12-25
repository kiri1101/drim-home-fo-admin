import { randomUUID } from 'node:crypto'

export interface Visitor {
  ip: string
  deviceId: string
  userAgent: string
  acceptLanguage: string
}

export const DEVICE_COOKIE = '__Host-drym_admin_did'
export const DEVICE_COOKIE_MAX_AGE = 31_536_000

export const VISITOR_HEADER = 'x-drym-visitor'
export const VISITOR_KEY_HEADER = 'x-drym-visitor-key'

export const INTERNAL_VISITOR_KEY = randomUUID()

const DEVICE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export function deviceIdFrom(cookie: string | undefined): { id: string, isNew: boolean } {
  return cookie !== undefined && DEVICE_ID.test(cookie)
    ? { id: cookie, isNew: false }
    : { id: randomUUID(), isNew: true }
}

export function normaliseIp(ip: string | undefined): string {
  return (ip ?? '').replace(/^::ffff:/, '')
}

export function forwardedClientIp(header: string | undefined): string | undefined {
  const last = header?.split(',').at(-1)?.trim()
  return last === '' ? undefined : last
}

export function inheritedVisitor(headers: Record<string, string | string[] | undefined>): Visitor | null {
  const body = headers[VISITOR_HEADER]
  if (headers[VISITOR_KEY_HEADER] !== INTERNAL_VISITOR_KEY || typeof body !== 'string') {
    return null
  }
  try {
    const value: unknown = JSON.parse(body)
    return isVisitor(value) ? value : null
  } catch {
    return null
  }
}

function isVisitor(value: unknown): value is Visitor {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const { ip, deviceId, userAgent, acceptLanguage } = value as Record<string, unknown>
  return typeof ip === 'string' && typeof deviceId === 'string' && DEVICE_ID.test(deviceId)
    && typeof userAgent === 'string' && typeof acceptLanguage === 'string'
}

declare module 'h3' {
  interface H3EventContext {
    visitor: Visitor
  }
}
