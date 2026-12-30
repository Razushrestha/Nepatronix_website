/**
 * Crawl the entire shop catalog from https://himalayansolution.com/
 * (all products from sitemap.xml + /search2 AJAX pagination),
 * preserve exact NPR prices (including sale & compare-at prices), stock,
 * SKUs, categories, descriptions, specifications, datasheets, and download
 * gallery images locally into public/shop/hs/, then bulk-upsert into MongoDB.
 *
 * Usage:
 *   npm run seed:shop:himalayan
 *   node scripts/crawl-himalayan-shop.mjs --dry-test <localHtmlPath>
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'fs'
import { resolve, basename, extname } from 'path'
import { createHash } from 'crypto'
import { spawnSync } from 'child_process'
import mongoose from 'mongoose'

const envPath = resolve(process.cwd(), '.env.local')
if (existsSync(envPath)) {
  const envContent = readFileSync(envPath, 'utf-8')
  const envVars = Object.fromEntries(
    envContent
      .split('\n')
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => {
        const [key, ...rest] = line.split('=')
        return [key.trim(), rest.join('=').trim().replace(/^"|"$/g, '')]
      })
  )
  Object.assign(process.env, envVars)
}

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nepatronix'
const BASE_URL = 'https://himalayansolution.com'
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const DATA_DIR = resolve(process.cwd(), 'data')
const CACHE_JSON = resolve(DATA_DIR, 'himalayan-products.json')
const IMG_SUBDIR = resolve(process.cwd(), 'public', 'shop', 'hs')
mkdirSync(DATA_DIR, { recursive: true })
mkdirSync(IMG_SUBDIR, { recursive: true })

const SKIP_IMAGE_RE = /placeholder\.jpg|70i5DwCTekjuk7dDm9ohiikkmaNVbxBrAjFatQ7c\.png|warranty-check-circle/i

function decodeEntities(str) {
  if (!str) return ''
  return String(str)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&times;/gi, '×')
    .replace(/&deg;/gi, '°')
    .replace(/&micro;/gi, 'µ')
    .replace(/&Omega;/g, 'Ω')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
}

function htmlToCleanText(html) {
  if (!html) return ''
  let s = String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/li>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' : ')
    .replace(/<\/(p|div|h[1-6]|ul|ol|table|section|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
  s = decodeEntities(s)
  return s
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t\u00A0]+/g, ' ').replace(/\s*:\s*:\s*/g, ': ').trim())
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function extractSpecifications(descHtml, descText) {
  const specs = []
  const seenKeys = new Set()

  const addSpec = (rawKey, rawVal) => {
    const k = decodeEntities(rawKey).replace(/^[•\-*\s]+/, '').trim()
    const v = decodeEntities(rawVal).replace(/\s+/g, ' ').trim()
    if (!k || !v || k.length > 48 || v.length > 140) return
    if (/^(http|https|note|overview|features|specifications|package|includes|common uses|description)$/i.test(k)) return
    const norm = k.toLowerCase()
    if (seenKeys.has(norm)) return
    seenKeys.add(norm)
    specs.push(`${k}: ${v}`)
  }

  // 1) Table rows <tr><td>Key</td><td>Value</td></tr>
  for (const row of String(descHtml || '').matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) =>
      decodeEntities(m[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
    )
    if (cells.length === 2 && cells[0] && cells[1]) {
      addSpec(cells[0], cells[1])
    }
  }

  // 2) Lines matching "Key: Value" or "Key - Value"
  for (const line of String(descText || '').split('\n')) {
    const clean = line.replace(/^[•\-*\s]+/, '').trim()
    const colonIdx = clean.indexOf(':')
    if (colonIdx > 1 && colonIdx < 45) {
      const k = clean.slice(0, colonIdx).trim()
      const v = clean.slice(colonIdx + 1).trim()
      if (v && !/^\/\//.test(v)) addSpec(k, v)
      continue
    }
    const dashMatch = clean.match(/^([A-Za-z][A-Za-z0-9 /()_-]{1,40}?)\s+[-–]\s+(.{1,100})$/)
    if (dashMatch) {
      addSpec(dashMatch[1], dashMatch[2])
    }
  }

  return specs.slice(0, 18).join('\n')
}

function parseNprNumber(raw) {
  if (raw == null) return 0
  const cleaned = String(raw).replace(/[^0-9.]/g, '')
  const val = Number(cleaned)
  return Number.isFinite(val) && val >= 0 ? Math.round(val) : 0
}

export function mapHimalayanCategory(catSlug = '', catName = '', title = '') {
  const slug = String(catSlug || '').toLowerCase()
  const text = `${slug} ${catName} ${title}`.toLowerCase()

  // 1) Exact / strong category slug matches
  if (
    /^(arduino|arduino-board|raspberry-pi|esp|boards|compatiable|shields|avr-development|arm-development|micro-bit|popeller|intel|beagalbone|android-things|pic|mbep|fpga|development-board-and-tools)$/.test(
      slug
    )
  ) {
    return 'boards'
  }
  if (
    /^(sensors|gas|motion|biometric|liquid-flow|touch|else-force|proximity|imaging|readers-scanners|pressure|humidity|sound-noise|light-color-photo|ph-sensor)$/.test(
      slug
    )
  ) {
    return 'sensors'
  }
  if (
    /^(motors-wheels|brushless-motor|dc-motor|stepper-motors|servo|solenoids|motors-1|moters|wheels|motor-drivers|drone|dji-drones)$/.test(
      slug
    )
  ) {
    return 'motors'
  }
  if (
    /^(kits|wireless-kit|bundles-product|fixed-bundle|flexible-bundle|project-kit-bundle|discount-bundle)$/.test(
      slug
    )
  ) {
    return 'kits'
  }
  if (
    /^(electric-tools|3d-printing|3d-milling|printing-accessories|filaments|cnc|robotics-and-cnc|measurement|project-box|heat-srink-tubes|saftey|heat-exchanger)$/.test(
      slug
    )
  ) {
    return 'tools'
  }
  if (
    /^(cables|usb-cable|diy-usb-connectors|one-to-one-cable|usb|ethernet|rf-connecter|connectors|connecter|wire|battery-holder|battery-charger|inductive-chargers|non-rechargable-battery|usb-battery)$/.test(
      slug
    )
  ) {
    return 'cables'
  }
  if (
    /^(wireless-and-iot|bluetooth|rf|xbee|rfid-nfc|remates|cellular|wifi|recivers|gsm-gps|lcd-display|graphic-lcd|vad|hdmi-dvi-decaders|graphic-led|hdmi-display|lcds|leds-matrices|rgb-matrices|modules|relay|audio-video|camera|logic|rtc|laser|solar|dac-programmers)$/.test(
      slug
    )
  ) {
    return 'modules'
  }
  if (slug === 'power') {
    if (/\b(motor|servo|stepper|bldc)\b/.test(text)) return 'motors'
    if (/\b(battery|lipo|charger|adapter|cable)\b/.test(text)) return 'cables'
    return 'modules'
  }
  if (
    /^(basic-electronics-components|diode|capaciter|resister|buzzer|semiconductor|transister|ics|switch|power-switchs|crystal|leds|leds-1|rgb-led|strips|segmented|magnet|component|component-1|component-2)$/.test(
      slug
    )
  ) {
    return 'other'
  }

  // 2) Fallback keyword matching on title/category name
  if (/\b(arduino|raspberry pi|esp32|esp8266|stm32|rp2040|rp2350|pico|nodemcu|development board|shield)\b/.test(text))
    return 'boards'
  if (/\b(sensor|ultrasonic|pir|dht11|dht22|bme280|bmp280|mpu6050|load cell|thermocouple|thermistor|accelerometer|gyroscope|lidar)\b/.test(text))
    return 'sensors'
  if (/\b(motor|servo|stepper|bldc|esc|propeller|drone|wheel|chassis|driver|solenoid|pump)\b/.test(text))
    return 'motors'
  if (/\b(starter kit|learning kit|diy kit|bundle|combo kit)\b/.test(text)) return 'kits'
  if (/\b(soldering|multimeter|oscilloscope|screwdriver|plier|cutter|tweezers|glue gun|breadboard|filament|3d printer|caliper|wrench|clamp)\b/.test(text))
    return 'tools'
  if (/\b(cable|connector|jumper|wire|header pin|jack|plug|socket|terminal|battery|lipo|charger|adapter)\b/.test(text))
    return 'cables'
  if (/\b(module|display|oled|tft|lcd|relay|bluetooth|wifi|lora|gps|gsm|rfid|buck|boost|regulator|amplifier|receiver|transmitter|camera)\b/.test(text))
    return 'modules'

  return 'other'
}

export function parseProductHtml(html, url, fallbackCat = '') {
  const slugFromUrl = decodeURIComponent(url.split('/product/')[1] || '')
    .split(/[?#]/)[0]
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')

  // Parse JSON-LD blocks
  let ldProduct = null
  let ldBreadcrumb = null
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const parsed = JSON.parse(m[1].trim())
      const items = Array.isArray(parsed) ? parsed : [parsed]
      for (const item of items) {
        if (item?.['@type'] === 'Product') ldProduct = item
        if (item?.['@type'] === 'BreadcrumbList') ldBreadcrumb = item
      }
    } catch {
      // ignore malformed ld+json
    }
  }

  // Title
  const h1Raw = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
  const name =
    decodeEntities(String(h1Raw || '').replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim() ||
    decodeEntities(ldProduct?.name || '').trim()

  if (!name) return null

  // Hidden product numeric ID
  const formBlock = html.match(/<form[^>]*id="option-choice-form"[\s\S]*?<\/form>/i)?.[0] || html
  const productId = formBlock.match(/<input[^>]*name="id"[^>]*value="(\d+)"/i)?.[1] || ''

  // Raw SKU
  const rawSku = decodeEntities(
    html.match(/id="variant_sku"[^>]*>([\s\S]*?)<\/span>/i)?.[1] ||
      html.match(/id="sku"[^>]*>([\s\S]*?)<\/span>/i)?.[1] ||
      ''
  )
    .replace(/<[^>]+>/g, '')
    .trim()

  // Price
  const offer = Array.isArray(ldProduct?.offers) ? ldProduct.offers[0] : ldProduct?.offers
  const ldPrice = parseNprNumber(offer?.price)
  const metaPrice = parseNprNumber(
    html.match(/<meta[^>]*property="product:price:amount"[^>]*content="([^"]+)"/i)?.[1] ||
      html.match(/<meta[^>]*property="og:price:amount"[^>]*content="([^"]+)"/i)?.[1]
  )
  const basePriceNpr = ldPrice || metaPrice || 0

  // Availability & Stock
  const availQtyMatch = html.match(/id="available-quantity"[^>]*>\s*(\d+)\s*</i)?.[1]
  const maxQtyMatch = formBlock.match(/<input[^>]*name="quantity"[^>]*max="(\d+)"/i)?.[1]
  const metaAvail = (
    html.match(/<meta[^>]*property="product:availability"[^>]*content="([^"]+)"/i)?.[1] ||
    String(offer?.availability || '')
  ).toLowerCase()

  let stock = 0
  if (availQtyMatch != null) {
    stock = Math.max(0, Number(availQtyMatch) || 0)
  } else if (maxQtyMatch != null) {
    stock = Math.max(0, Number(maxQtyMatch) || 0)
  } else if (metaAvail.includes('outofstock') || metaAvail.includes('out of stock')) {
    stock = 0
  } else if (metaAvail.includes('instock') || metaAvail.includes('in stock')) {
    stock = 10
  }

  // Breadcrumb category
  let catName = ''
  let catSlug = fallbackCat
  if (Array.isArray(ldBreadcrumb?.itemListElement)) {
    const catCrumbs = ldBreadcrumb.itemListElement.filter(
      (el) => typeof el?.item === 'string' && el.item.includes('/category/')
    )
    const deepest = catCrumbs[catCrumbs.length - 1]
    if (deepest) {
      catName = decodeEntities(deepest.name || '').trim()
      catSlug = String(deepest.item.split('/category/')[1] || '').split(/[?#]/)[0].trim()
    }
  }
  const category = mapHimalayanCategory(catSlug, catName, name)

  // Gallery images
  const galleryUrls = []
  const addImg = (u) => {
    if (!u) return
    let full = decodeEntities(String(u).trim())
    if (full.startsWith('//')) full = `https:${full}`
    else if (full.startsWith('/')) full = `${BASE_URL}${full}`
    if (!/^https?:\/\//i.test(full)) return
    if (SKIP_IMAGE_RE.test(full)) return
    if (!galleryUrls.includes(full)) galleryUrls.push(full)
  }

  for (const m of html.matchAll(/<img[^>]+class="[^"]*lightbox-source[^"]*"[^>]*>/gi)) {
    const src =
      m[0].match(/\bdata-src="([^"]+)"/i)?.[1] ||
      m[0].match(/\bsrc="([^"]+)"/i)?.[1]
    addImg(src)
  }
  if (Array.isArray(ldProduct?.image)) {
    for (const img of ldProduct.image) addImg(img)
  } else if (typeof ldProduct?.image === 'string') {
    addImg(ldProduct.image)
  }
  const ogImg = html.match(/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/i)?.[1]
  addImg(ogImg)

  // Short description & full description
  const shortHtml =
    html.match(/<div class="product-short-excerpt[^"]*">\s*<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] || ''
  let shortDescription = htmlToCleanText(shortHtml).replace(/\s+/g, ' ').trim()

  const descSectionHtml =
    html.match(
      /<section id="description">[\s\S]*?<div class="[^"]*aiz-editor-data[^"]*">([\s\S]*?)<\/div>\s*<\/div>\s*<\/section>/i
    )?.[1] || ''
  let description = htmlToCleanText(descSectionHtml)
  // Strip AI-paste trailing prompt lines occasionally left in Himalayan descriptions
  description = description
    .replace(/\n*Would you like me to [^\n]+\??\s*$/i, '')
    .trim()

  if (!shortDescription) {
    const ldDesc = htmlToCleanText(ldProduct?.description || '').replace(/\s+/g, ' ').trim()
    shortDescription = ldDesc || description.split('\n')[0] || `${name}${catName ? ` (${catName})` : ''}`
  }
  if (shortDescription.length > 260) {
    shortDescription = `${shortDescription.slice(0, 257).trim()}...`
  }
  if (!description) {
    description = shortDescription
  }

  const specifications = extractSpecifications(descSectionHtml, description)

  // Datasheet PDF link inside description section
  const datasheetUrl =
    descSectionHtml.match(/href="([^"]+\.pdf(?:\?[^"]*)?)"/i)?.[1] || ''

  // Keywords
  const rawMetaKeywords =
    html.match(/<meta[^>]*name="keywords"[^>]*content="([^"]*)"/i)?.[1] || ''
  const keywords = [
    ...new Set(
      [
        name,
        catName,
        ...decodeEntities(rawMetaKeywords)
          .replace(/\[|\]|"|null/gi, '')
          .split(',')
          .map((k) => k.trim()),
      ].filter((k) => k && k.length >= 2 && k.length <= 60)
    ),
  ].slice(0, 15)

  // Also scan carousel boxes on this page for any discounted product prices & extra product URLs
  const carouselDeals = []
  const extraSlugs = []
  for (const m of html.matchAll(/https:\/\/himalayansolution\.com\/product\/([a-z0-9-]+)/gi)) {
    extraSlugs.push(m[1].toLowerCase())
  }
  for (const box of html.matchAll(
    /<a\s+href="https:\/\/himalayansolution\.com\/product\/([a-z0-9-]+)"[^>]*>[\s\S]{0,600}?<span[^>]*>\s*Rs\.?\s*([\d,]+(?:\.\d+)?)\s*<\/span>\s*<del[^>]*>\s*Rs\.?\s*([\d,]+(?:\.\d+)?)\s*<\/del>/gi
  )) {
    const cSlug = box[1].toLowerCase()
    const salePrice = parseNprNumber(box[2])
    const comparePrice = parseNprNumber(box[3])
    if (salePrice > 0 && comparePrice > salePrice) {
      carouselDeals.push({ slug: cSlug, salePrice, comparePrice })
    }
  }

  return {
    url,
    slug: slugFromUrl,
    productId,
    rawSku,
    name,
    category,
    sourceCategoryName: catName,
    sourceCategorySlug: catSlug,
    basePriceNpr,
    stock,
    shortDescription,
    description,
    specifications,
    datasheetUrl,
    keywords,
    galleryUrls: galleryUrls.slice(0, 4),
    carouselDeals,
    extraSlugs,
  }
}

async function fetchWithRetry(url, options = {}, retries = 3) {
  let lastErr
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 25000)
    try {
      const res = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          'User-Agent': UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          ...(options.headers || {}),
        },
      })
      clearTimeout(timer)
      if (res.status === 404) return { status: 404, ok: false, res }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return { status: res.status, ok: true, res }
    } catch (err) {
      clearTimeout(timer)
      lastErr = err
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)))
      }
    }
  }
  throw lastErr
}

async function runPool(items, concurrency, worker) {
  let idx = 0
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const current = idx++
      if (current >= items.length) break
      await worker(items[current], current)
    }
  })
  await Promise.all(runners)
}

async function discoverAllProductUrls() {
  const slugToCat = new Map()

  // 1) Sitemap
  console.log('1️⃣  Fetching sitemap.xml ...')
  const { res: smRes } = await fetchWithRetry(`${BASE_URL}/sitemap.xml`)
  const smXml = await smRes.text()
  for (const m of smXml.matchAll(/<loc>https:\/\/himalayansolution\.com\/product\/([^<\s?#]+)<\/loc>/gi)) {
    slugToCat.set(m[1].trim().toLowerCase(), '')
  }
  console.log(`   Sitemap product URLs: ${slugToCat.size}`)

  // 2) /search + /search2 AJAX pages 1..150
  console.log('2️⃣  Crawling /search2 listing pages for complete catalog & category hints ...')
  const { res: p1Res } = await fetchWithRetry(`${BASE_URL}/search`)
  const cookies = (p1Res.headers.getSetCookie?.() || [])
    .map((c) => c.split(';')[0])
    .filter(Boolean)
    .join('; ')
  const p1Html = await p1Res.text()
  const csrf = p1Html.match(/<meta[^>]*name="csrf-token"[^>]*content="([^"]+)"/i)?.[1] || ''
  const totalCount = Number(p1Html.match(/id="total_product_count"[^>]*>\s*(\d+)/i)?.[1] || 1712)
  const maxPage = Math.ceil(totalCount / 12) + 2

  const extractSearchCards = (htmlChunk) => {
    for (const card of htmlChunk.matchAll(
      /<div class="modern-product-card">([\s\S]*?)<div class="mpc-price">/gi
    )) {
      const body = card[1]
      const cat = body.match(/https:\/\/himalayansolution\.com\/category\/([a-z0-9-]+)/i)?.[1] || ''
      const slug = body.match(/https:\/\/himalayansolution\.com\/product\/([a-z0-9-]+)/i)?.[1] || ''
      if (slug) slugToCat.set(slug.toLowerCase(), cat.toLowerCase())
    }
    for (const m of htmlChunk.matchAll(/https:\/\/himalayansolution\.com\/product\/([a-z0-9-]+)/gi)) {
      const s = m[1].toLowerCase()
      if (!slugToCat.has(s)) slugToCat.set(s, '')
    }
  }

  extractSearchCards(p1Html)

  const pages = Array.from({ length: maxPage - 1 }, (_, i) => i + 2)
  let donePages = 1
  await runPool(pages, 12, async (page) => {
    try {
      const { ok, res } = await fetchWithRetry(`${BASE_URL}/search2?page=${page}`, {
        headers: {
          Accept: 'application/json, text/javascript, */*; q=0.01',
          'X-Requested-With': 'XMLHttpRequest',
          ...(csrf ? { 'X-CSRF-TOKEN': csrf } : {}),
          ...(cookies ? { Cookie: cookies } : {}),
        },
      })
      if (ok) {
        const json = await res.json()
        if (json?.product_html) extractSearchCards(json.product_html)
      }
    } catch {
      // sitemap fallback already covers almost all URLs
    }
    donePages++
    if (donePages % 25 === 0 || donePages === maxPage) {
      process.stdout.write(`\r   Listing pages scanned: ${donePages}/${maxPage} (unique products: ${slugToCat.size})`)
    }
  })
  console.log(`\n   Total unique product slugs discovered: ${slugToCat.size}`)
  return slugToCat
}

async function downloadProductImage(remoteUrl) {
  const urlObj = new URL(remoteUrl)
  const rawBase = basename(urlObj.pathname)
  const extRaw = extname(rawBase).toLowerCase()
  const safeExt = ['.webp', '.jpg', '.jpeg', '.png', '.gif'].includes(extRaw) ? extRaw : '.webp'
  const stem = rawBase
    .slice(0, rawBase.length - extRaw.length)
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
  const hash = createHash('md5').update(remoteUrl).digest('hex').slice(0, 6)
  const filename = `${stem || 'img'}-${hash}${safeExt}`
  const destPath = resolve(IMG_SUBDIR, filename)
  const publicPath = `/shop/hs/${filename}`

  if (existsSync(destPath)) {
    try {
      if (statSync(destPath).size >= 400) return publicPath
    } catch {
      // re-download
    }
  }

  try {
    const { ok, res } = await fetchWithRetry(
      remoteUrl,
      { headers: { Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8' } },
      2
    )
    if (!ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length < 400) return null
    writeFileSync(destPath, buf)
    return publicPath
  } catch {
    return null
  }
}

function assignUniqueSku(item, index, usedSkus) {
  let candidate = String(item.rawSku || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-_./]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

  if (/^\d+$/.test(candidate)) {
    candidate = `HS-${candidate}`
  }
  if (!candidate) {
    candidate = item.productId ? `HS-ID${item.productId}` : `HS-P${String(index + 1).padStart(4, '0')}`
  }
  if (!usedSkus.has(candidate)) {
    usedSkus.add(candidate)
    return candidate
  }
  const withId = item.productId ? `${candidate}-${item.productId}` : `${candidate}-${index + 1}`
  if (!usedSkus.has(withId)) {
    usedSkus.add(withId)
    return withId
  }
  let suffix = 2
  while (usedSkus.has(`${withId}-${suffix}`)) suffix++
  const finalSku = `${withId}-${suffix}`
  usedSkus.add(finalSku)
  return finalSku
}

async function main() {
  // Support offline parser testing: node scripts/crawl-himalayan-shop.mjs --dry-test <file>
  if (process.argv[2] === '--dry-test') {
    const file = process.argv[3]
    const html = readFileSync(file, 'utf-8')
    const urlMatch = html.match(/<meta[^>]*property="og:url"[^>]*content="([^"]+)"/i)?.[1] || `${BASE_URL}/product/test`
    const parsed = parseProductHtml(html, urlMatch)
    console.log(JSON.stringify({ ...parsed, extraSlugs: parsed?.extraSlugs?.length }, null, 2))
    return
  }

  const forceRecrawl = process.argv.includes('--fresh')
  const fromCacheOnly = process.argv.includes('--from-cache')
  const cachedMap = new Map()
  if (!forceRecrawl && existsSync(CACHE_JSON)) {
    try {
      const prev = JSON.parse(readFileSync(CACHE_JSON, 'utf-8'))
      if (Array.isArray(prev)) {
        for (const p of prev) {
          if (p?.slug && p?.name) cachedMap.set(p.slug, p)
        }
        console.log(`Loaded ${cachedMap.size} cached products from ${CACHE_JSON}`)
      }
    } catch {
      // ignore invalid cache
    }
  }

  const slugToCat = fromCacheOnly && cachedMap.size > 0 ? new Map() : await discoverAllProductUrls()
  const discountMap = new Map()
  for (const p of cachedMap.values()) {
    for (const d of p.carouselDeals || []) {
      discountMap.set(d.slug, { salePrice: d.salePrice, comparePrice: d.comparePrice })
    }
  }

  // Crawl all missing product pages (plus any newly discovered slugs from carousels)
  let round = 1
  let failedSlugs = []
  while (round <= 2) {
    const toFetch = [...slugToCat.entries()].filter(([slug]) => !cachedMap.has(slug))
    if (toFetch.length === 0) break

    console.log(`3️⃣  Fetching ${toFetch.length} product detail pages (round ${round}, concurrency 16) ...`)
    let completed = 0
    let notFound = 0
    failedSlugs = []

    await runPool(toFetch, 16, async ([slug, fallbackCat]) => {
      const url = `${BASE_URL}/product/${slug}`
      try {
        const { ok, status, res } = await fetchWithRetry(url)
        if (!ok) {
          if (status === 404) notFound++
          else failedSlugs.push(slug)
        } else {
          const html = await res.text()
          const parsed = parseProductHtml(html, url, fallbackCat)
          if (parsed) {
            cachedMap.set(parsed.slug || slug, parsed)
            for (const d of parsed.carouselDeals || []) {
              discountMap.set(d.slug, { salePrice: d.salePrice, comparePrice: d.comparePrice })
            }
            for (const extra of parsed.extraSlugs || []) {
              if (!slugToCat.has(extra)) slugToCat.set(extra, '')
            }
          }
        }
      } catch {
        failedSlugs.push(slug)
      }

      completed++
      if (completed % 50 === 0 || completed === toFetch.length) {
        process.stdout.write(
          `\r   Crawled: ${completed}/${toFetch.length} | saved: ${cachedMap.size} | 404: ${notFound} | err: ${failedSlugs.length}`
        )
      }
      if (completed % 250 === 0) {
        writeFileSync(CACHE_JSON, JSON.stringify([...cachedMap.values()], null, 2))
      }
    })
    console.log('')
    writeFileSync(CACHE_JSON, JSON.stringify([...cachedMap.values()], null, 2))
    round++
  }

  const allItems = [...cachedMap.values()]
  console.log(`   Total parsed products: ${allItems.length} | Active discount deals detected: ${discountMap.size}`)

  // 4) Download all unique gallery images locally
  const uniqueImgUrls = [...new Set(allItems.flatMap((p) => p.galleryUrls || []))]
  console.log(`4️⃣  Downloading ${uniqueImgUrls.length} unique gallery images into public/shop/hs/ (concurrency 24) ...`)
  const imgUrlToLocal = new Map()
  let imgDone = 0
  let imgOk = 0
  await runPool(uniqueImgUrls, 24, async (remoteUrl) => {
    const localPath = await downloadProductImage(remoteUrl)
    if (localPath) {
      imgUrlToLocal.set(remoteUrl, localPath)
      imgOk++
    }
    imgDone++
    if (imgDone % 100 === 0 || imgDone === uniqueImgUrls.length) {
      process.stdout.write(`\r   Images processed: ${imgDone}/${uniqueImgUrls.length} (ready: ${imgOk})`)
    }
  })
  console.log('')

  if (!fromCacheOnly && existsSync(resolve(process.cwd(), 'scripts', 'clean-shop-images.py'))) {
    console.log('4.5️⃣  Removing watermarks and studio backgrounds via scripts/clean-shop-images.py ...')
    spawnSync('python', [resolve(process.cwd(), 'scripts', 'clean-shop-images.py')], { stdio: 'inherit' })
  }

  // 5) Build ShopProduct documents & bulk-upsert into MongoDB
  console.log('5️⃣  Connecting to MongoDB and bulk-upserting shopproducts ...')
  await mongoose.connect(MONGODB_URI)
  const col = mongoose.connection.db.collection('shopproducts')
  await col.createIndex({ sku: 1 }, { unique: true })
  await col.createIndex({ slug: 1 }, { unique: true })

  const usedSkus = new Set()
  const usedSlugs = new Set()
  const now = new Date()
  const ops = []
  const keepSkus = []

  // Sort deterministically by productId / slug
  allItems.sort((a, b) => Number(a.productId || 0) - Number(b.productId || 0) || a.slug.localeCompare(b.slug))

  for (let i = 0; i < allItems.length; i++) {
    const item = allItems[i]
    const sku = assignUniqueSku(item, i, usedSkus)
    keepSkus.push(sku)

    let slug = item.slug || `product-${i + 1}`
    if (usedSlugs.has(slug)) {
      slug = `${slug}-${item.productId || i + 1}`
    }
    usedSlugs.add(slug)

    // Apply exact sale & compare-at price when discounted
    const deal = discountMap.get(item.slug)
    let priceNpr = item.basePriceNpr
    let compareAtPriceNpr = undefined
    if (deal && deal.salePrice > 0 && deal.comparePrice > deal.salePrice) {
      priceNpr = deal.salePrice
      compareAtPriceNpr = deal.comparePrice
    }

    const localGallery = (item.galleryUrls || [])
      .map((u) => imgUrlToLocal.get(u))
      .filter(Boolean)

    const frontUrl = localGallery[0] || '/shop-placeholder.svg'
    const backUrl = localGallery[1] || ''

    const frontImage = { url: frontUrl, alt: `${item.name} front`, caption: '' }
    const backImage = backUrl ? { url: backUrl, alt: `${item.name} back`, caption: '' } : undefined
    const images =
      localGallery.length > 0
        ? localGallery.map((url, idx) => ({
            url,
            alt: idx === 0 ? `${item.name} front` : idx === 1 ? `${item.name} back` : `${item.name} view ${idx + 1}`,
            caption: '',
          }))
        : [frontImage]

    const isFeatured =
      item.stock > 0 &&
      /\b(arduino uno|esp32|raspberry pi|starter kit|multimeter|hc-sr04|dht11|l298n|sg90)\b/i.test(item.name) &&
      keepSkus.length <= 250

    const docSet = {
      sku,
      name: item.name,
      slug,
      category: item.category,
      shortDescription: item.shortDescription,
      description: item.description,
      specifications: item.specifications,
      priceNpr,
      stock: 100,
      lowStockAlert: 5,
      unit: 'piece',
      frontImage,
      images,
      datasheetUrl: item.datasheetUrl || '',
      featured: isFeatured,
      status: 'published',
      seoTitle: `${item.name} Price in Nepal | Nepatronix Shop`,
      seoDescription: item.shortDescription,
      keywords: item.keywords,
      imageAlt: `${item.name} — buy online in Nepal at Nepatronix`,
      updatedAt: now,
    }

    const updateDoc = {
      $set: compareAtPriceNpr ? { ...docSet, compareAtPriceNpr } : docSet,
      $setOnInsert: { createdAt: now },
    }
    if (!compareAtPriceNpr) {
      updateDoc.$unset = { compareAtPriceNpr: '' }
    }
    if (backImage) {
      updateDoc.$set.backImage = backImage
    } else {
      updateDoc.$unset = { ...(updateDoc.$unset || {}), backImage: '' }
    }

    // Avoid conflicting slug collisions on existing docs with different SKUs
    ops.push({
      deleteMany: {
        filter: { slug, sku: { $ne: sku } },
      },
    })
    ops.push({
      updateOne: {
        filter: { sku },
        update: updateDoc,
        upsert: true,
      },
    })
  }

  const BATCH = 500
  for (let b = 0; b < ops.length; b += BATCH) {
    await col.bulkWrite(ops.slice(b, b + BATCH), { ordered: true })
    process.stdout.write(`\r   Upserted operations: ${Math.min(b + BATCH, ops.length)}/${ops.length}`)
  }
  console.log('')

  const archived = await col.updateMany(
    { sku: { $nin: keepSkus }, status: 'published' },
    { $set: { status: 'archived', updatedAt: now } }
  )

  const publishedCount = await col.countDocuments({ status: 'published' })
  const byCat = await col
    .aggregate([{ $match: { status: 'published' } }, { $group: { _id: '$category', count: { $sum: 1 } } }])
    .toArray()

  await mongoose.disconnect()
  console.log(`\n✅ Himalayan Solution import complete!`)
  console.log(`   Published products: ${publishedCount} (archived previous samples: ${archived.modifiedCount})`)
  console.log(`   Category breakdown:`, Object.fromEntries(byCat.map((c) => [c._id, c.count])))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
