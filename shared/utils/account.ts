import type { AdminPayload, SignInStep } from '../types/account'

const ADMIN_ROLES = ['admin', 'superadmin']

const STEP_PAGES: Record<Exclude<SignInStep, 'done'>, string> = {
  setup: '/connexion/activer',
  code: '/connexion/code',
}

export function isAdmin(user: AdminPayload): boolean {
  return (user.roles ?? []).some(role => ADMIN_ROLES.includes(role))
}

export function pageInstead(path: string, step: SignInStep | null): string | null {
  const wanted = step === null ? '/connexion' : step === 'done' ? null : STEP_PAGES[step]
  if (wanted === null) {
    return /^\/connexion(?:\/|$)/i.test(path) ? '/' : null
  }
  return path === wanted ? null : wanted
}
