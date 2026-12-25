export type SignInStep = 'setup' | 'code' | 'done'

export interface AccountSnapshot {
  firstName: string
  step: SignInStep
}

export interface AdminPayload {
  first_name: string
  roles?: string[]
}

export interface SignInForm {
  email: string
  password: string
}

export type CodeForm = { code: string } | { recovery_code: string }

export interface ProtectionSetup {
  key: string
  qrCode: string
}
