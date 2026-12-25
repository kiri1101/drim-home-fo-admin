export function pickFields(body: unknown, fields: readonly string[]): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return {}
  }
  return Object.fromEntries(Object.entries(body).filter(([name]) => fields.includes(name)))
}
