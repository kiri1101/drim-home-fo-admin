export default defineEventHandler(async (event) => {
  const { data } = await laravel<{ data: { recovery_codes: string[] } }>(event, '/auth/two-factor/confirm', {
    method: 'POST',
    body: pickFields(await readBody(event), ['code']),
    account: 'signing-in',
  })
  return { account: await moveAccountTo(event, 'done'), recoveryCodes: data.recovery_codes }
})
