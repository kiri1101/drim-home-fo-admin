export default defineEventHandler(async (event) => {
  await laravel(event, '/auth/two-factor/challenge', {
    method: 'POST',
    body: pickFields(await readBody(event), ['code', 'recovery_code']),
    account: 'signing-in',
  })
  return { account: await moveAccountTo(event, 'done') }
})
