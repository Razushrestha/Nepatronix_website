import { NextRequest, NextResponse } from 'next/server'
import { requireRole } from '@/lib/auth'
import { connectToDatabase } from '@/lib/mongodb'
import { ShopProduct } from '@/lib/models'
import { parseShopWorkbook, shopTemplateCsv } from '@/lib/shop/parse-import'
import { slugifyShop } from '@/lib/shop/constants'

export const runtime = 'nodejs'

export async function GET() {
  const user = await requireRole(['admin', 'editor'])
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return new NextResponse(shopTemplateCsv(), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="nepatronix-shop-template.csv"',
    },
  })
}

export async function POST(req: NextRequest) {
  const user = await requireRole(['admin', 'editor'])
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const form = await req.formData()
  const file = form.get('file')
  const dryRun = String(form.get('dryRun') || '') === '1'
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Upload a CSV or Excel file' }, { status: 400 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  const { rows, issues } = parseShopWorkbook(buffer)
  if (!rows.length) {
    return NextResponse.json({ error: 'No valid rows', issues }, { status: 400 })
  }

  if (dryRun) {
    return NextResponse.json({
      preview: rows.slice(0, 25),
      count: rows.length,
      issues,
    })
  }

  await connectToDatabase()
  let created = 0
  let updated = 0
  const writeIssues = [...issues]

  for (const row of rows) {
    try {
      const existing = await ShopProduct.findOne({ sku: row.sku })
      const payload = {
        sku: row.sku,
        name: row.name,
        slug: existing?.slug || row.slug || slugifyShop(row.sku),
        category: row.category,
        priceNpr: row.priceNpr,
        stock: row.stock,
        status: row.status,
        shortDescription: row.shortDescription,
        datasheetUrl: row.datasheetUrl,
        ...(row.imageUrl
          ? { frontImage: { url: row.imageUrl, alt: `${row.name} front`, caption: '' } }
          : {}),
        ...(row.backImageUrl
          ? { backImage: { url: row.backImageUrl, alt: `${row.name} back`, caption: '' } }
          : {}),
        ...((row.imageUrl || row.backImageUrl)
          ? {
              images: [
                ...(row.imageUrl ? [{ url: row.imageUrl, alt: `${row.name} front`, caption: '' }] : []),
                ...(row.backImageUrl ? [{ url: row.backImageUrl, alt: `${row.name} back`, caption: '' }] : []),
              ],
            }
          : {}),
      }
      if (existing) {
        await ShopProduct.updateOne({ _id: existing._id }, { $set: payload })
        updated += 1
      } else {
        await ShopProduct.create(payload)
        created += 1
      }
    } catch (err) {
      writeIssues.push({ row: 0, message: `${row.sku}: ${err instanceof Error ? err.message : 'write failed'}` })
    }
  }

  return NextResponse.json({ success: true, created, updated, issues: writeIssues })
}
