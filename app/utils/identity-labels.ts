import type { DocumentFile, WaitingPerson } from '#shared/types/verification'

export const DOCUMENTS: Record<string, string> = { cni: 'Carte d’identité', passport: 'Passeport' }

const FILES = { recto: 'Recto', verso: 'Verso', photo: 'Photo de la personne' }

export const REASONS = [
  { label: 'Photo floue', message: 'Une photo est floue. Reprenez-la à la lumière du jour, sans couper les bords.' },
  { label: 'Nom différent', message: 'Le nom sur le document n’est pas celui de votre compte. Envoyez un document à votre nom.' },
  { label: 'Document expiré', message: 'Votre document a expiré. Envoyez un document encore valable.' },
  { label: 'Visage non reconnu', message: 'Le visage sur la photo n’est pas celui du document. Reprenez une photo de votre visage, de face et bien éclairée.' },
]

export const MAX_REASON = 1000

export const fullName = (person: WaitingPerson): string => `${person.firstName} ${person.lastName}`
export const accountLabel = (person: WaitingPerson): string => person.isAgent ? 'Agent' : 'Locataire'
export const documentLabel = (person: WaitingPerson): string => DOCUMENTS[person.document] ?? person.document

export const fileLabel = (person: WaitingPerson, file: DocumentFile): string => person.document === 'passport' && file === 'recto' ? 'Passeport' : FILES[file]

export function ofPerson(name: string): string {
  return /^[aeiouy]/i.test(name.normalize('NFD')) ? `d’${name}` : `de ${name}`
}

export function toggleReason(text: string, message: string): string {
  if (text.includes(message)) {
    return text.replace(message, '').replaceAll(/\n{2,}/g, '\n').trim()
  }
  return [text.trim(), message].filter(Boolean).join('\n')
}
