import { unstable_cache } from 'next/cache'
import { connectToDatabase } from '@/lib/mongodb'
import { ShopOrder, ShopProduct } from '@/lib/models'
import { SHOP_CATEGORIES, type ShopCategory } from '@/lib/shop/constants'
import { findComponentSeo, type ComponentSeo } from '@/lib/shop/component-catalog'
import { enrichOrderItemsList } from '@/lib/shop/order-items'

export type PublicProduct = {
  sku: string
  name: string
  slug: string
  category: ShopCategory | string
  shortDescription: string
  description: string
  specifications: string
  priceNpr: number
  compareAtPriceNpr?: number
  stock: number
  unit: string
  datasheetUrl: string
  featured: boolean
  imageUrl: string
  frontImageUrl: string
  backImageUrl: string
  imageVersion: string
  images: { url: string; alt?: string }[]
  keywords: string[]
  seoTitle: string
  seoDescription: string
  imageAlt: string
  faqs: { question: string; answer: string }[]
  catalogImage: string
}

function asImage(value: unknown): { url: string; alt?: string } | null {
  if (!value || typeof value !== 'object') return null
  const img = value as { url?: string; alt?: string }
  if (!img.url) return null
  return { url: String(img.url), alt: img.alt }
}

/** Next.js production only serves public/ files from the last build. Runtime shop photos go through /api/shop-media. */
function publicImageUrl(url: string, version: number) {
  const [path, query] = url.split('?')
  let served = path
  if (/^\/shop\/.+\.(jpe?g|png|webp|gif|svg)$/i.test(path)) {
    served = `/api/shop-media/${path.slice('/shop/'.length)}`
  }
  if (query) return `${served}?${query}`
  if (version && !served.startsWith('data:')) return `${served}?v=${version}`
  return served
}

function cleanProductText(raw: unknown): string {
  return String(raw || '')
    .replace(/&Prime;/g, '″')
    .replace(/&prime;/g, '′')
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&lsquo;|&rsquo;/g, "'")
    .replace(/&plusmn;/gi, '±')
    .replace(/&bull;/gi, '•')
    .replace(/&nbsp;/gi, ' ')
}

function mapProduct(doc: Record<string, unknown>): PublicProduct {
  const sku = String(doc.sku || '')
  const name = cleanProductText(doc.name).trim()
  const seo: ComponentSeo | undefined = findComponentSeo(sku, name)
  const listed = Array.isArray(doc.images)
    ? (doc.images as unknown[]).map(asImage).filter((i): i is { url: string; alt?: string } => Boolean(i))
    : []
  const front = asImage(doc.frontImage) || listed[0] || (seo ? { url: seo.image, alt: seo.imageAlt } : null)
  const back = asImage(doc.backImage) || (listed[1]?.url !== front?.url ? listed[1] : undefined)
  const seenUrls = new Set<string>()
  const images = [front, back, ...listed].filter((i): i is { url: string; alt?: string } => {
    if (!i?.url || seenUrls.has(i.url)) return false
    seenUrls.add(i.url)
    return true
  })
  const imageUrl = front?.url || seo?.image || '/shop-placeholder.svg'
  const updated = doc.updatedAt ? new Date(String(doc.updatedAt)).getTime() : 0
  const withVersion = (url: string) => publicImageUrl(url, updated)
  const dbShort = cleanProductText(doc.shortDescription).trim()
  const dbDesc = cleanProductText(doc.description).replace(/<[^>]+>/g, ' ').trim()
  const dbSpecs = cleanProductText(doc.specifications).trim()
  return {
    sku,
    name: name || seo?.name || '',
    slug: String(doc.slug || ''),
    category: String(doc.category || seo?.category || 'other'),
    shortDescription: dbShort.length >= 40 ? dbShort : seo?.shortDescription || dbShort,
    description: dbDesc.length >= 80 ? dbDesc : seo?.description || dbDesc,
    specifications: dbSpecs.length >= 20 ? dbSpecs : seo?.specifications || dbSpecs,
    priceNpr: Number(doc.priceNpr) || 0,
    compareAtPriceNpr: doc.compareAtPriceNpr != null ? Number(doc.compareAtPriceNpr) : undefined,
    stock: Number(doc.stock) || 0,
    unit: String(doc.unit || 'piece'),
    datasheetUrl: String(doc.datasheetUrl || ''),
    featured: Boolean(doc.featured),
    imageUrl: withVersion(imageUrl),
    frontImageUrl: withVersion(imageUrl),
    backImageUrl: back?.url ? withVersion(back.url) : '',
    imageVersion: updated ? String(updated) : '',
    images: images.map((img) => ({
      ...img,
      url: withVersion(img.url),
      alt: img.alt || seo?.imageAlt || name,
    })),
    keywords: Array.isArray(doc.keywords) && (doc.keywords as string[]).length
      ? (doc.keywords as string[])
      : seo?.keywords || [],
    seoTitle: String(doc.seoTitle || '').trim() || seo?.seoTitle || `${name} in Nepal | Nepatronix Shop`,
    seoDescription:
      String(doc.seoDescription || '').trim() ||
      (dbShort.length >= 40 ? dbShort : seo?.shortDescription || dbShort) ||
      `Buy ${name} online in Nepal from Nepatronix. 2-day delivery from Kupondole, Lalitpur.`,
    imageAlt: String(doc.imageAlt || '').trim() || seo?.imageAlt || `${name} — Nepatronix shop Nepal`,
    faqs: seo?.faqs || [],
    catalogImage: seo?.image || imageUrl,
  }
}

export async function listPublishedProducts(category?: string, q?: string) {
  await connectToDatabase()
  const filter: Record<string, unknown> = { status: 'published' }
  if (category && SHOP_CATEGORIES.some((c) => c.value === category)) {
    filter.category = category
  }
  const query = (q || '').trim()
  if (query) {
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const rx = new RegExp(escaped, 'i')
    filter.$or = [
      { name: rx },
      { sku: rx },
      { shortDescription: rx },
      { description: rx },
      { specifications: rx },
    ]
  }
  const docs = await ShopProduct.find(filter).sort({ featured: -1, name: 1 }).lean()
  return (docs as Record<string, unknown>[]).map(mapProduct)
}

const getCachedProductBySlug = unstable_cache(
  async (slug: string) => {
    await connectToDatabase()
    const doc = await ShopProduct.findOne({ slug, status: 'published' }).lean()
    return doc ? mapProduct(doc as Record<string, unknown>) : null
  },
  ['shop-product-detail-v2'],
  { revalidate: 60, tags: ['shop'] }
)

export async function getPublishedProduct(slug: string) {
  if (!slug) return null
  return getCachedProductBySlug(slug)
}

export async function getPublicOrder(orderId: string) {
  await connectToDatabase()
  const order = await ShopOrder.findOne({ orderId }).lean()
  if (!order) return null
  const o = JSON.parse(JSON.stringify(order)) as Record<string, unknown>
  await enrichOrderItemsList([o])
  return {
    orderId: String(o.orderId),
    name: String(o.name),
    email: String(o.email),
    phone: String(o.phone || ''),
    secondaryPhone: String(o.secondaryPhone || ''),
    city: String(o.city || ''),
    deliveryLocation: String(o.deliveryLocation || ''),
    landmark: String(o.landmark || ''),
    buyerPan: String(o.buyerPan || ''),
    buyerAddress: String(o.buyerAddress || ''),
    notes: String(o.notes || ''),
    fulfillment: 'delivery',
    status: String(o.status),
    subtotalNpr: o.subtotalNpr != null ? Number(o.subtotalNpr) : undefined,
    discountType: String(o.discountType || 'amount'),
    discountValue: Number(o.discountValue) || 0,
    discountNpr: Number(o.discountNpr) || 0,
    vatEnabled: Boolean(o.vatEnabled),
    vatPercent: Number(o.vatPercent) || 13,
    vatNpr: Number(o.vatNpr) || 0,
    totalNpr: Number(o.totalNpr) || 0,
    items: Array.isArray(o.items) ? o.items : [],
    emailSent: Boolean(o.resendId),
    createdAt: o.createdAt,
  }
}

export function categoryLabel(value: string) {
  return SHOP_CATEGORIES.find((c) => c.value === value)?.label || value
}
