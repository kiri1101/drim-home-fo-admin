const DEVELOPMENT_SITE_ORIGIN = 'http://localhost:3001'

export default defineNitroPlugin(() => {
  const { sessionPassword, sessionHours, siteOrigin, public: { lateAfterDays } } = useRuntimeConfig()
  const problems: string[] = []
  if (!(Number(sessionHours) > 0 && Number(sessionHours) <= 24)) {
    problems.push(`NUXT_SESSION_HOURS must be a number of hours above 0 and up to 24 (got "${sessionHours}").`)
  }
  if (!(Number(lateAfterDays) > 0)) {
    problems.push(`NUXT_PUBLIC_LATE_AFTER_DAYS must be a number of days above 0 (got "${lateAfterDays}").`)
  }
  if (process.env.NODE_ENV === 'production') {
    if (sessionPassword.length < 32) {
      problems.push('NUXT_SESSION_PASSWORD must be set to a secret of at least 32 characters.')
    }
    if (!URL.canParse(siteOrigin) || new URL(siteOrigin).origin !== siteOrigin || siteOrigin === DEVELOPMENT_SITE_ORIGIN) {
      problems.push(`NUXT_SITE_ORIGIN must be set to this site's own origin, with no path or final slash, such as https://admin.example.com (got "${siteOrigin}").`)
    }
  }
  if (problems.length > 0) {
    throw new Error(`Refusing to start: ${problems.join(' ')}`)
  }
})
