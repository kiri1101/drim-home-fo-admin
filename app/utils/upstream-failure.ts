export interface UpstreamFailure {
  status: number
  retryAfter: number | null
}

export function upstreamFailure(error: unknown): UpstreamFailure | null {
  if (typeof error !== 'object' || error === null) {
    return null
  }
  const { statusCode, data } = error as { statusCode?: unknown, data?: { data?: { retry_after?: unknown } } | null }
  if (typeof statusCode !== 'number') {
    return null
  }
  const raw = data?.data?.retry_after
  const seconds = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : Number.NaN
  return { status: statusCode, retryAfter: Number.isInteger(seconds) && seconds > 0 ? seconds : null }
}
