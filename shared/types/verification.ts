export type DocumentFile = 'recto' | 'verso' | 'photo'

export interface WaitingPerson {
  id: string
  firstName: string
  lastName: string
  isAgent: boolean
  agencyName: string | null
  document: string
  attempt: number
  sentAt: string
}

export interface Queue {
  people: WaitingPerson[]
  waiting: number
  page: number
  lastPage: number
  readAt: string
}

export interface AgentDetails {
  agencyName: string | null
  zones: string[]
  proposals: string[]
  years: number | null
  phone: string | null
}

export interface Verification extends WaitingPerson {
  status: 'pending' | 'approved' | 'rejected'
  files: DocumentFile[]
  isLastAttempt: boolean
  maxAttempts: number
  retryHours: number
  agent: AgentDetails | null
  reviewer: string | null
  readAt: string
}

export type Decision = { decision: 'approve' } | { decision: 'reject', reason: string }
