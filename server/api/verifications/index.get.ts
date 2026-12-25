import type { Queue } from '#shared/types/verification'

interface PendingPage {
  data: VerificationPayload[]
  meta: { total: number, current_page: number, last_page: number }
}

export default defineEventHandler(async (event): Promise<Queue> => {
  const page = Math.max(1, Math.trunc(Number(getQuery(event).page)) || 1)
  const { data, meta } = await laravel<PendingPage>(event, '/admin/verifications', { query: `page=${page}`, account: 'admin' })
  return { people: data.map(toPerson), waiting: meta.total, page: meta.current_page, lastPage: meta.last_page, readAt: new Date().toISOString() }
})
