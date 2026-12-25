export default defineEventHandler(async (event) => {
  const id = verificationId(event)
  const { decision, reason } = pickFields(await readBody(event), ['decision', 'reason'])
  if (decision !== 'approve' && decision !== 'reject') {
    throw createError({ statusCode: 400, statusMessage: 'Unknown decision' })
  }
  await laravel(event, `/admin/verifications/${id}/review`, {
    method: 'POST',
    body: decision === 'approve' ? { decision } : { decision, rejection_reason: reason },
    account: 'admin',
  })
  return { decided: true }
})
