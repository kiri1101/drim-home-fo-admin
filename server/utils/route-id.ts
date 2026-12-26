import { createError, getRouterParam, type H3Event } from 'h3'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function routeId(event: H3Event): string {
  const id = getRouterParam(event, 'id') ?? ''
  if (!UUID.test(id)) {
    throw createError({ statusCode: 404, statusMessage: 'Unknown record' })
  }
  return id
}
