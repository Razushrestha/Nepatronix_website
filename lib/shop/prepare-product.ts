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
  const front = asImage(body.frontImage) || listed[0]
  const back = asImage(body.backImage) || listed[1]
  if (front) body.frontImage = front
  if (back) body.backImage = back
  const gallery = [front, back].filter(Boolean)
  if (gallery.length) body.images = gallery

  return body
}
