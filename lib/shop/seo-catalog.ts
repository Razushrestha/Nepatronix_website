import { unstable_cache } from 'next/cache'
import { COMPONENT_CATALOG, absoluteShopImage } from '@/lib/shop/component-catalog'
import { categoryLabel, listPublishedProducts, type PublicProduct } from '@/lib/shop/queries'
import { formatNpr } from '@/lib/shop/constants'

export const SEO_SITE_URL = 'https://nepatronix.org'

export type SeoShopProduct = {
  sku: string
  name: string
  slug: string
  url: string
  category: string
  categoryLabel: string
  shortDescription: string
  description: string
  specifications: string
  priceNpr: number | null
  compareAtPriceNpr: number | null
  priceLabel: string
  currency: 'NPR'
  availability: 'InStock' | 'OutOfStock'
  stock: number
  unit: string
  image: string
  images: string[]
  imageAlt: string
  keywords: string[]
  faqs: { question: string; answer: string }[]
}

export type SeoShopCatalog = {
  source: 'shop' | 'catalog'
  products: SeoShopProduct[]
  categories: { label: string; count: number }[]
}

function absoluteImage(raw: string, site = SEO_SITE_URL): string {
  const url = String(raw || '').trim()
  if (!url || url.startsWith('data:')) return ''
  return absoluteShopImage(url, site)
}

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const v of values) {
    if (!v || seen.has(v)) continue
    seen.add(v)
    out.push(v)
  }
  return out
}

function normalizeText(raw: string): string {
  return String(raw || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function oneLine(raw: string): string {
  return String(raw || '').replace(/\s+/g, ' ').trim()
}

function summarizeCategories(products: SeoShopProduct[]): { label: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const p of products) {
    counts.set(p.categoryLabel, (counts.get(p.categoryLabel) || 0) + 1)
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
}

function fromPublicProduct(p: PublicProduct, site: string): SeoShopProduct {
  const images = uniqueStrings(
    [p.imageUrl, p.frontImageUrl, p.backImageUrl, ...p.images.map((img) => img.url)].map((u) => absoluteImage(u, site))
  )
  const description = normalizeText(p.description || p.shortDescription)
  const shortDescription = oneLine(p.shortDescription || p.description).slice(0, 240)
  const priceNpr = Number.isFinite(p.priceNpr) ? p.priceNpr : null
  return {
    sku: p.sku,
    name: oneLine(p.name),
    slug: p.slug,
    url: `${site}/shop/${p.slug}`,
    category: String(p.category || 'other'),
    categoryLabel: categoryLabel(String(p.category || 'other')),
    shortDescription,
    description,
    specifications: normalizeText(p.specifications),
    priceNpr,
    compareAtPriceNpr:
      p.compareAtPriceNpr != null && p.compareAtPriceNpr > (priceNpr ?? 0) ? p.compareAtPriceNpr : null,
    priceLabel: priceNpr != null ? formatNpr(priceNpr) : 'Price on product page',
    currency: 'NPR',
    availability: p.stock > 0 ? 'InStock' : 'OutOfStock',
    stock: p.stock,
    unit: p.unit || 'piece',
    image: absoluteImage(p.imageUrl || p.frontImageUrl, site) || images[0] || `${site}/shop-placeholder.svg`,
    images: images.length ? images : [`${site}/shop-placeholder.svg`],
    imageAlt: oneLine(p.imageAlt || p.name),
    keywords: Array.isArray(p.keywords) ? p.keywords.filter(Boolean) : [],
    faqs: Array.isArray(p.faqs) ? p.faqs : [],
  }
}

function fromStaticCatalog(item: (typeof COMPONENT_CATALOG)[number], site: string): SeoShopProduct {
  const slug = item.skuHint.toLowerCase()
  const image = absoluteImage(item.image, site)
  return {
    sku: item.skuHint,
    name: item.name,
    slug,
    url: `${site}/shop`,
    category: item.category,
    categoryLabel: categoryLabel(item.category),
    shortDescription: oneLine(item.shortDescription),
    description: normalizeText(item.description),
    specifications: normalizeText(item.specifications),
    priceNpr: null,
    compareAtPriceNpr: null,
    priceLabel: 'Price on product page',
    currency: 'NPR',
    availability: 'InStock',
    stock: 0,
    unit: 'piece',
    image: image || `${site}/shop-placeholder.svg`,
    images: image ? [image] : [`${site}/shop-placeholder.svg`],
    imageAlt: item.imageAlt,
    keywords: item.keywords,
    faqs: item.faqs,
  }
}

async function loadSeoShopCatalogUncached(site: string): Promise<SeoShopCatalog> {
  try {
    const rows = await listPublishedProducts()
    if (rows.length) {
      const products = rows.map((p) => fromPublicProduct(p, site))
      return { source: 'shop', products, categories: summarizeCategories(products) }
    }
  } catch {
    // fall back to the static catalog so SEO/AEO/GEO endpoints never go empty
  }
  const products = COMPONENT_CATALOG.map((item) => fromStaticCatalog(item, site))
  return { source: 'catalog', products, categories: summarizeCategories(products) }
}

const cachedSeoShopCatalog = unstable_cache(
  async () => loadSeoShopCatalogUncached(SEO_SITE_URL),
  ['shop-seo-catalog-v1'],
  { revalidate: 1800, tags: ['shop'] }
)

export async function getSeoShopCatalog(): Promise<SeoShopCatalog> {
  return cachedSeoShopCatalog()
}
