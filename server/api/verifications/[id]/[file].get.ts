const LARAVEL_FILES = new Map([['recto', 'document'], ['verso', 'document-back'], ['photo', 'selfie']])

export default defineEventHandler(async (event) => {
  const id = verificationId(event)
  const file = LARAVEL_FILES.get(getRouterParam(event, 'file') ?? '')
  if (file === undefined) {
    throw createError({ statusCode: 404, statusMessage: 'Unknown document' })
  }
  const bytes = new Uint8Array(await laravel<ArrayBuffer>(event, `/admin/verifications/${id}/${file}`, { account: 'admin', bytes: true }))
  const type = fileType(bytes)
  if (type === null) {
    throw createError({ statusCode: 415, statusMessage: 'Unexpected document type' })
  }
  setResponseHeader(event, 'Content-Type', type)
  return bytes
})
