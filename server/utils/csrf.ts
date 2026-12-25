export interface CsrfInput {
  method: string
  path: string
  origin?: string
  secFetchSite?: string
  contentType?: string
  siteOrigin: string
}

export type CsrfVerdict = 'allow' | 'cross-origin' | 'not-json'

const READS = ['GET', 'HEAD', 'OPTIONS']
const OWN_FETCH_SITES = ['same-origin', 'none']

export function csrfVerdict(input: CsrfInput): CsrfVerdict {
  if (READS.includes(input.method.toUpperCase())) {
    return 'allow'
  }
  const crossOrigin = input.origin === undefined
    ? input.secFetchSite !== undefined && !OWN_FETCH_SITES.includes(input.secFetchSite)
    : input.origin !== input.siteOrigin
  if (crossOrigin) {
    return 'cross-origin'
  }
  return input.contentType?.split(';')[0]!.trim().toLowerCase() === 'application/json' ? 'allow' : 'not-json'
}
