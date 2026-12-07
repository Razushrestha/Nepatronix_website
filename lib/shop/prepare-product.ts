import { slugifyShop } from '@/lib/shop/constants'

type ImageValue = { url?: string; alt?: string; caption?: string }

function asImage(value: unknown): ImageValue | undefined {
  if (!value || typeof value !== 'object') return undefined
  const img = value as ImageValue
  const url = String(img.url || '').trim()
  if (!url) return undefined
  return { url, alt: String(img.alt || ''), caption: String(img.caption || '') }
}

export function prepareShopProductBody(body: Record<string, unknown>) {
  if (body.sku != null) body.sku = String(body.sku).trim().toUpperCase()
  if (!body.slug && body.name) body.slug = slugifyShop(String(body.name))
  else if (body.slug) body.slug = slugifyShop(String(body.slug))
  if (body.priceNpr != null) body.priceNpr = Number(body.priceNpr) || 0
  if (body.stock != null) body.stock = Math.max(0, Number(body.stock) || 0)

  const listed = Array.isArray(body.images) ? (body.images as unknown[]).map(asImage).filter(Boolean) : []
  const frontCleared = Object.prototype.hasOwnProperty.call(body, 'frontImage') && !asImage(body.frontImage)
  const backCleared = Object.prototype.hasOwnProperty.call(body, 'backImage') && !asImage(body.backImage)
  const front = asImage(body.frontImage) || (!frontCleared ? listed[0] : undefined)
  const back =
    asImage(body.backImage) ||
    (!backCleared && listed[1]?.url !== front?.url ? listed[1] : undefined)
  if (front) body.frontImage = front
  else delete body.frontImage
  if (back) body.backImage = back
  else delete body.backImage
  body.images = [front, back].filter(Boolean)

  return body
}
