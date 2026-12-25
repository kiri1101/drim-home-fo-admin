import { crc32, deflateSync } from 'node:zlib'
import { askLaravel, fromLaravel, LARAVEL, type Person } from './admins'

function chunk(name: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(name), data])
  const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)]
  size.writeUInt32BE(data.length)
  sum.writeUInt32BE(crc32(body))
  return Buffer.concat([size, body, sum])
}

export function picture(width: number, height: number, [red, green, blue]: [number, number, number]): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height, 4)
  header.set([8, 2], 8)
  const row = Buffer.concat([Buffer.alloc(1), Buffer.alloc(width * 3, Buffer.from([red, green, blue]))])
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.concat(Array<Buffer>(height).fill(row)))), chunk('IEND', Buffer.alloc(0))])
}

export function pdf(text: string): Buffer {
  const stream = `BT /F1 24 Tf 40 100 Td (${text}) Tj ET`
  const objects = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 340 214]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${stream.length}>>stream\n${stream}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
  let file = '%PDF-1.4\n'
  const starts = objects.map((object, index) => {
    const start = file.length
    file += `${index + 1} 0 obj${object}endobj\n`
    return `${String(start).padStart(10, '0')} 00000 n \n`
  })
  return Buffer.from(`${file}xref\n0 6\n0000000000 65535 f \n${starts.join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${file.length}\n%%EOF`)
}

export const PICTURES = { recto: picture(856, 540, [226, 214, 190]), verso: picture(856, 540, [190, 210, 226]), photo: picture(600, 800, [210, 190, 226]) }

const sent: string[] = []

export async function emptyQueue(admin: Person): Promise<void> {
  const left: string[] = []
  for (const id of sent.splice(0)) {
    const response = await askLaravel(`/admin/verifications/${id}/review`, admin.token, { decision: 'reject', rejection_reason: 'Fin des tests' })
    if (!response.ok && response.status !== 422) {
      left.push(`${id} (${response.status})`)
    }
  }
  if (left.length > 0) {
    throw new Error(`Test requests still in the queue: ${left.join(', ')}`)
  }
}

export async function sendIdentity(person: Person, document: 'cni' | 'passport', number: string, recto = PICTURES.recto): Promise<string> {
  const form = new FormData()
  const attach = (field: string, bytes: Buffer) => form.append(field, new Blob([new Uint8Array(bytes)]), bytes.subarray(0, 4).toString() === '%PDF' ? 'a.pdf' : 'a.png')
  form.append('document_type', document)
  form.append('document_number', number)
  attach('document_file', recto)
  if (document === 'cni') {
    attach('document_back_file', PICTURES.verso)
  }
  attach('selfie_file', PICTURES.photo)
  const response = await globalThis.fetch(`${LARAVEL}/verification`, { method: 'POST', headers: { Accept: 'application/json', Authorization: `Bearer ${person.token}` }, body: form })
  if (!response.ok) {
    throw new Error(`Laravel refused the documents (${response.status}): ${await response.text()}`)
  }
  const { data } = await response.json() as { data: { id: string } }
  sent.push(data.id)
  return data.id
}

export async function canPublish(agent: Person): Promise<boolean> {
  const { data } = await fromLaravel<{ data: { publishing: { enabled: boolean } } }>('/auth/me', agent.token)
  return data.publishing.enabled
}
