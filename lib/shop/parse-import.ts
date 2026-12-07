import * as XLSX from 'xlsx'
import { CSV_TEMPLATE_HEADERS, SHOP_CATEGORIES, slugifyShop } from '@/lib/shop/constants'

const CATEGORY_VALUES = new Set(SHOP_CATEGORIES.map((c) => c.value))

export type ImportRow = {
  sku: string
  name: string
  category: string
  priceNpr: number
  stock: number
  status: 'draft' | 'published' | 'archived'
  shortDescription: string
  imageUrl: string
  backImageUrl: string
  datasheetUrl: string
  slug: string
}

export type ImportIssue = { row: number; message: string }

function cell(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const match = Object.keys(row).find((k) => k.trim().toLowerCase() === key)
    if (match != null && row[match] != null && String(row[match]).trim() !== '') {
      return String(row[match]).trim()
    }
  }
  return ''
}

function parseStatus(raw: string): ImportRow['status'] {
  const s = raw.toLowerCase()
  if (s === 'published' || s === 'live') return 'published'
  if (s === 'archived') return 'archived'
  return 'draft'
}

export function parseShopWorkbook(buffer: Buffer): { rows: ImportRow[]; issues: ImportIssue[] } {
  const workbook = XLSX.read(buffer, { type: 'buffer' })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) return { rows: [], issues: [{ row: 0, message: 'Workbook has no sheets' }] }
  const sheet = workbook.Sheets[sheetName]
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
  const rows: ImportRow[] = []
  const issues: ImportIssue[] = []

  json.forEach((raw, i) => {
    const excelRow = i + 2
    const sku = cell(raw, 'sku').toUpperCase()
    const name = cell(raw, 'name')
    if (!sku) {
      issues.push({ row: excelRow, message: 'SKU is required' })
      return
    }
    if (!name) {
      issues.push({ row: excelRow, message: 'Name is required' })
      return
    }
    const categoryRaw = cell(raw, 'category').toLowerCase() || 'other'
    const category = CATEGORY_VALUES.has(categoryRaw) ? categoryRaw : 'other'
    const priceNpr = Number(String(cell(raw, 'price_npr', 'price', 'pricenpr')).replace(/[, ]/g, ''))
    if (!Number.isFinite(priceNpr) || priceNpr < 0) {
      issues.push({ row: excelRow, message: 'price_npr must be a number' })
      return
    }
    rows.push({
      sku,
      name,
      category,
      priceNpr,
      stock: Math.max(0, Number(cell(raw, 'stock')) || 0),
      status: parseStatus(cell(raw, 'status')),
      shortDescription: cell(raw, 'short_description', 'shortdescription'),
      imageUrl: cell(raw, 'image_url_front', 'image_url', 'image', 'front_image'),
      backImageUrl: cell(raw, 'image_url_back', 'back_image'),
      datasheetUrl: cell(raw, 'datasheet_url', 'datasheet'),
      slug: slugifyShop(name) || slugifyShop(sku),
    })
  })

  return { rows, issues }
}

export function shopTemplateCsv(): string {
  const sample = [
    CSV_TEMPLATE_HEADERS.join(','),
    'NPX-ARD-UNO,Arduino Uno R3,boards,1850,40,published,ATmega328P development board,,,',
    'NPX-KIT-IOT,IoT Starter Kit,kits,6500,12,draft,Sensors + board kit for Level 1,,,',
  ]
  return sample.join('\n')
}
