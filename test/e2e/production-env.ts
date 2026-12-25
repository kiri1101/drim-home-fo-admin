export function useProductionEnv(port: number): string {
  process.env.NUXT_SESSION_PASSWORD ||= 'e2e-only-session-secret-not-for-production-use'
  process.env.NUXT_SITE_ORIGIN = `http://127.0.0.1:${port}`
  return process.env.NUXT_SITE_ORIGIN
}
