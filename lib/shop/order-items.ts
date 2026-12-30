import { ShopProduct } from '@/lib/models'

export function normalizeShopMediaUrl(rawUrl?: string): string {
  const url = String(rawUrl || '').trim()
  if (!url) return '/shop-placeholder.svg'
  const [path, query] = url.split('?')
  if (/^\/shop\/.+\.(jpe?g|png|webp|gif|svg)$/i.test(path)) {
    const served = `/api/shop-media/${path.slice('/shop/'.length)}`
    return query ? `${served}?${query}` : served
  }
  return url
}

type RawOrderItem = {
  sku?: string
  name?: string
  qty?: number
  priceNpr?: number
  imageUrl?: string
}

/**
 * Ensures every order item has a valid `imageUrl` by looking up `ShopProduct`
 * for any SKUs whose `imageUrl` was not saved on the order document yet.
 */
export async function enrichOrderItemsList<T extends { items?: unknown }>(orders: T[]): Promise<T[]> {
  const missingSkus = new Set<string>()
  for (const order of orders) {
    if (!Array.isArray(order.items)) continue
    for (const raw of order.items as RawOrderItem[]) {
      const sku = String(raw?.sku || '').trim().toUpperCase()
      if (sku && !raw?.imageUrl) missingSkus.add(sku)
    }
  }

  const skuToImg = new Map<string, string>()
  if (missingSkus.size > 0) {
    const products = await ShopProduct.find({ sku: { $in: [...missingSkus] } })
      .select('sku frontImage images updatedAt')
      .lean()
    for (const p of products as Record<string, unknown>[]) {
      const sku = String(p.sku || '').toUpperCase()
      const front = (p.frontImage as { url?: string } | undefined)?.url
      const firstListed = Array.isArray(p.images) ? (p.images[0] as { url?: string } | undefined)?.url : ''
      const chosen = front || firstListed || '/shop-placeholder.svg'
      const ver = p.updatedAt ? new Date(String(p.updatedAt)).getTime() : 0
      const norm = normalizeShopMediaUrl(chosen)
      skuToImg.set(sku, ver && !norm.includes('?') ? `${norm}?v=${ver}` : norm)
    }
  }

  for (const order of orders) {
    if (!Array.isArray(order.items)) continue
    order.items = (order.items as RawOrderItem[]).map((it) => {
      const sku = String(it?.sku || '').trim().toUpperCase()
      const existing = it?.imageUrl ? normalizeShopMediaUrl(it.imageUrl) : ''
      return {
        ...it,
        imageUrl: existing || skuToImg.get(sku) || '/shop-placeholder.svg',
      }
    })
  }

  return orders
}
