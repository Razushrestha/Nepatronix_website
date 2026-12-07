type ImageValue = { url?: string; alt?: string; caption?: string }

function asImage(value: unknown): ImageValue | undefined {
  if (!value || typeof value !== 'object') return undefined
  const img = value as ImageValue
  const url = String(img.url || '').trim()
  if (!url) return undefined
  return { url, alt: String(img.alt || ''), caption: String(img.caption || '') }
}

/**
 * Keep GridFS `/api/files/:id` URLs. Copying into public/shop after `next build`
 * 404s in production because Next only serves public files from the last build.
 */
export async function persistShopImages(body: Record<string, unknown>) {
  const front = asImage(body.frontImage)
  const back = asImage(body.backImage)
  if (front) body.frontImage = front
  else delete body.frontImage
  if (back) body.backImage = back
  else delete body.backImage
  body.images = [front, back].filter(Boolean)
  return { front, back }
}
