import type { H3Event } from 'h3'
import type { UpstreamOutcome } from './upstream'
import type { Visitor } from './visitor'

export interface LaravelRequest {
  query?: string
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: Record<string, unknown> | FormData
  account?: 'admin' | 'signing-in'
  token?: string
  bytes?: boolean
  timeoutMs?: number
}

export async function laravel<T>(event: H3Event, path: string, request: LaravelRequest = {}): Promise<T> {
  const { query = '', method = 'GET', body, account, token: given, bytes = false } = request
  const { apiBase, apiTimeoutMs } = useRuntimeConfig(event)
  const headers = forwardedHeaders(event.context.visitor)
  if (account !== undefined || given !== undefined) {
    headers.Authorization = `Bearer ${given ?? await accountToken(event, account)}`
  }

  const started = performance.now()
  try {
    return await $fetch<unknown>(`${apiBase}/api/v1${path}${query === '' ? '' : `?${query}`}`, {
      method,
      body,
      timeout: Number(request.timeoutMs ?? apiTimeoutMs),
      responseType: bytes ? 'arrayBuffer' : 'json',
      retry: 0,
      headers,
    }) as T
  } catch (error) {
    const outcome = outcomeOf(error)
    if (isUpstreamFailure(outcome)) {
      console.error(upstreamLogLine(method, path, outcome, performance.now() - started))
    }
    if (outcome.kind === 'response' && outcome.status === 429 && outcome.retryAfter !== null) {
      event.node.res.setHeader('Retry-After', outcome.retryAfter)
    }
    if (account !== undefined && refusesAccount(outcome)) {
      await endAccountSession(event)
    }
    throw upstreamError(outcome)
  }
}

function forwardedHeaders(visitor: Visitor): Record<string, string> {
  const headers: Record<string, string> = { 'Accept': 'application/json', 'X-Device-Id': visitor.deviceId }
  if (visitor.ip !== '') {
    headers['X-Forwarded-For'] = visitor.ip
  }
  if (visitor.userAgent !== '') {
    headers['User-Agent'] = visitor.userAgent
  }
  if (visitor.acceptLanguage !== '') {
    headers['Accept-Language'] = visitor.acceptLanguage
  }
  return headers
}

function readable(data: unknown): unknown {
  if (!(data instanceof ArrayBuffer)) {
    return data
  }
  try {
    return JSON.parse(new TextDecoder().decode(data))
  } catch {
    return null
  }
}

function outcomeOf(error: unknown): UpstreamOutcome {
  const { response, data, cause } = (error ?? {}) as { response?: Response, data?: unknown, cause?: unknown }
  if (response instanceof Response) {
    return { kind: 'response', status: response.status, body: readable(data), retryAfter: response.headers.get('retry-after') }
  }
  return (cause as { name?: unknown } | undefined)?.name === 'TimeoutError' ? { kind: 'timeout' } : { kind: 'unreachable' }
}
