import { createWriteStream } from 'fs'
import { mkdir } from 'fs/promises'
import { extname, join } from 'path'
import { pipeline } from 'stream/promises'
import { getFile } from '@/lib/gridfs'

type ImageValue = { url?: string; alt?: string; caption?: string }

function asImage(value: unknown): ImageValue | undefined {
  if (!value || typeof value !== 'object') return undefined
  const img = value as ImageValue
  const url = String(img.url || '').trim()
  if (!url) return undefined
  return { url, alt: String(img.alt || ''), caption: String(img.caption || '') }
}

async function materializeGridFs(sku: string, side: 'front' | 'back', img: ImageValue): Promise<ImageValue> {
  const match = img.url?.match(/\/api\/files\/([a-f0-9]{24})/i)
  if (!match) return img
  try {
    const file = await getFile(match[1])
    if (!file) return img
    const ext = (extname(file.filename) || '.jpg').toLowerCase()
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg'
    const filename = `${sku}-${side}-${match[1].slice(-8)}${safeExt}`
    const dir = join(process.cwd(), 'public', 'shop')
    await mkdir(dir, { recursive: true })
    await pipeline(file.stream as NodeJS.ReadableStream, createWriteStream(join(dir, filename)))
    return { ...img, url: `/shop/${filename}` }
  } catch {
    return img
  }
}

export async function persistShopImages(body: Record<string, unknown>) {
  const sku = String(body.sku || 'NPX').replace(/[^A-Z0-9-]/gi, '') || 'NPX'
  let front = asImage(body.frontImage)
  let back = asImage(body.backImage)
  if (front) front = await materializeGridFs(sku, 'front', front)
  if (back) back = await materializeGridFs(sku, 'back', back)
  if (front) body.frontImage = front
  else delete body.frontImage
  if (back) body.backImage = back
  else delete body.backImage
  body.images = [front, back].filter(Boolean)
  return { front, back }
}
