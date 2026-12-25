import type { IncomingHttpHeaders } from 'node:http'
import type { H3Event } from 'h3'
import type { Visitor } from '../utils/visitor'

export default defineEventHandler((event) => {
  const headers = event.node.req.headers
  const inherited = inheritedVisitor(headers)
  delete headers[VISITOR_HEADER]
  delete headers[VISITOR_KEY_HEADER]

  const visitor = inherited ?? visitorOf(event)
  event.context.visitor = visitor
  passOn(headers, visitor)
})

function visitorOf(event: H3Event): Visitor {
  const device = deviceIdFrom(getCookie(event, DEVICE_COOKIE))
  if (device.isNew) {
    setCookie(event, DEVICE_COOKIE, device.id, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: DEVICE_COOKIE_MAX_AGE })
  }
  const forwarded = useRuntimeConfig(event).trustProxy ? forwardedClientIp(getHeader(event, 'x-forwarded-for')) : undefined
  return {
    ip: normaliseIp(forwarded ?? getRequestIP(event)),
    deviceId: device.id,
    userAgent: getHeader(event, 'user-agent') ?? '',
    acceptLanguage: getHeader(event, 'accept-language') ?? '',
  }
}

function passOn(headers: IncomingHttpHeaders, visitor: Visitor): void {
  headers[VISITOR_HEADER] = JSON.stringify(visitor)
  headers[VISITOR_KEY_HEADER] = INTERNAL_VISITOR_KEY
}
