import type { AccountSnapshot, CodeForm, ProtectionSetup, SignInForm } from '#shared/types/account'

export function useAccount() {
  const account = useState<AccountSnapshot | null>('account', () => null)

  async function asAccount<T>(request: Promise<T>): Promise<T> {
    try {
      return await request
    } catch (error) {
      if (endsSession(error)) {
        account.value = null
      }
      throw error
    }
  }

  async function refresh(): Promise<void> {
    await asAccount($fetch('/api/auth/account')).catch(() => undefined)
  }

  async function signIn(form: SignInForm): Promise<void> {
    account.value = (await $fetch<{ account: AccountSnapshot }>('/api/auth/login', { method: 'POST', body: form })).account
  }

  async function startProtection(): Promise<ProtectionSetup | null> {
    const answer = await asAccount($fetch<{ setup: ProtectionSetup } | { account: AccountSnapshot }>('/api/auth/two-factor', { method: 'POST', body: {} }))
    if ('setup' in answer) {
      return answer.setup
    }
    account.value = answer.account
    return null
  }

  async function confirmProtection(code: string): Promise<string[]> {
    const answer = await asAccount($fetch<{ account: AccountSnapshot, recoveryCodes: string[] }>('/api/auth/two-factor/confirm', { method: 'POST', body: { code } }))
    account.value = answer.account
    return answer.recoveryCodes
  }

  async function sendCode(form: CodeForm): Promise<void> {
    account.value = (await asAccount($fetch<{ account: AccountSnapshot }>('/api/auth/two-factor/challenge', { method: 'POST', body: form }))).account
  }

  async function signOut(): Promise<void> {
    await $fetch('/api/auth/logout', { method: 'POST', body: {} })
    account.value = null
  }

  return { account: readonly(account), asAccount, refresh, signIn, startProtection, confirmProtection, sendCode, signOut }
}
