import type { AccountSnapshot } from '#shared/types/account'

declare module 'h3' {
  interface H3EventContext {
    account?: AccountSnapshot | null
  }
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  if (!event.path.startsWith('/api/')) {
    event.context.account = await readAccount(event)
  }
})
