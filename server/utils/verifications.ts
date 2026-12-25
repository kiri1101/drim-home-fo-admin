import { createError, getRouterParam, type H3Event } from 'h3'
import type { DocumentFile, Verification, WaitingPerson } from '#shared/types/verification'

export interface VerificationPayload {
  id: string
  user: { first_name: string, last_name: string, roles: string[], profile: { agency_name: string | null } | null }
  document_type: { value: string }
  status: { value: Verification['status'] }
  agent_details?: { agency_name: string | null, zone_coverage: string[] | null, zone_proposals: string[], years_experience: number | null, business_phone: string | null }
  reviewer?: { first_name: string, last_name: string } | null
  attempt_number: number
  created_at: string
}

export type VerificationLimits = Record<'verification.max_attempts' | 'verification.cooldown_hours', number>

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

const SIGNATURES: [string, number[]][] = [
  ['image/jpeg', [0xFF, 0xD8, 0xFF]],
  ['image/png', [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]],
  ['application/pdf', [0x25, 0x50, 0x44, 0x46, 0x2D]],
]

export function fileType(bytes: Uint8Array): string | null {
  return SIGNATURES.find(([, signature]) => signature.every((byte, index) => bytes[index] === byte))?.[0] ?? null
}

export function verificationId(event: H3Event): string {
  const id = getRouterParam(event, 'id') ?? ''
  if (!UUID.test(id)) {
    throw createError({ statusCode: 404, statusMessage: 'Unknown request' })
  }
  return id
}

export function toPerson(payload: VerificationPayload): WaitingPerson {
  const { user } = payload
  const isAgent = user.roles.includes('agent')
  return {
    id: payload.id,
    firstName: user.first_name,
    lastName: user.last_name,
    isAgent,
    agencyName: isAgent ? user.profile?.agency_name ?? null : null,
    document: payload.document_type.value,
    attempt: payload.attempt_number,
    sentAt: payload.created_at,
  }
}

function limit(limits: VerificationLimits, key: keyof VerificationLimits): number {
  if (!(limits[key] >= 0)) {
    throw createError({ statusCode: 502, statusMessage: `Laravel gave no usable ${key}` })
  }
  return limits[key]
}

export function toDetail(payload: VerificationPayload, limits: VerificationLimits): Omit<Verification, 'readAt'> {
  const { agent_details: details, reviewer } = payload
  const files: DocumentFile[] = payload.document_type.value === 'passport' ? ['recto', 'photo'] : ['recto', 'verso', 'photo']
  const maxAttempts = limit(limits, 'verification.max_attempts')
  return {
    ...toPerson(payload),
    status: payload.status.value,
    files,
    maxAttempts,
    isLastAttempt: payload.attempt_number >= maxAttempts,
    retryHours: limit(limits, 'verification.cooldown_hours'),
    agent: details === undefined
      ? null
      : { agencyName: details.agency_name, zones: details.zone_coverage ?? [], proposals: details.zone_proposals, years: details.years_experience, phone: details.business_phone },
    reviewer: reviewer ? `${reviewer.first_name} ${reviewer.last_name}` : null,
  }
}
