import { NextRequest, NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/mongodb'
import { ShopOrder, ShopProduct } from '@/lib/models'
import { makeOrderId } from '@/lib/shop/constants'
import { normalizeShopMediaUrl } from '@/lib/shop/order-items'
import { sendShopOrderEmail } from '@/lib/shop/send-order-email'

export const runtime = 'nodejs'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const hits = new Map<string, { n: number; t: number }>()

function rateLimit(ip: string) {
  const now = Date.now()
  const row = hits.get(ip)
  if (!row || now - row.t > 60 * 60 * 1000) {
    hits.set(ip, { n: 1, t: now })
    return true
  }
  if (row.n >= 8) return false
  row.n += 1
  return true
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!rateLimit(ip)) {
    return NextResponse.json({ error: 'Too many checkout attempts. Try again later.' }, { status: 429 })
  }

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const name = String(body.name || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  const phone = String(body.phone || '').trim()
  const secondaryPhone = String(body.secondaryPhone || '').trim()
  const city = String(body.city || '').trim()
  const deliveryLocation = String(body.deliveryLocation || '').trim()
  const landmark = String(body.landmark || '').trim()
  const buyerPan = String(body.buyerPan || '').trim()
  const notes = String(body.notes || '').trim()
  const fulfillment = 'delivery' as const
  const rawItems = Array.isArray(body.items) ? body.items : []

  if (!name || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'Full name and a valid email address are required' }, { status: 400 })
  }
  if (!phone) {
    return NextResponse.json({ error: 'Primary contact phone number is required' }, { status: 400 })
  }
  if (!city || !deliveryLocation || !landmark) {
    return NextResponse.json(
      { error: 'Please enter your city/district, delivery location (street/area), and nearest landmark for delivery' },
      { status: 400 }
    )
  }
  if (!rawItems.length) {
    return NextResponse.json({ error: 'Cart is empty' }, { status: 400 })
  }

  const composedAddress = [
    deliveryLocation,
    landmark ? `Near ${landmark}` : '',
    city,
  ]
    .filter(Boolean)
    .join(', ')

  await connectToDatabase()

  const lines: { sku: string; name: string; qty: number; priceNpr: number; imageUrl: string }[] = []
  for (const raw of rawItems) {
    const sku = String(raw.sku || '').trim().toUpperCase()
    const qty = Math.max(0, Math.floor(Number(raw.qty) || 0))
    if (!sku || qty < 1) continue
    const product = await ShopProduct.findOne({ sku, status: 'published' })
    if (!product) {
      return NextResponse.json({ error: `Unknown or unpublished SKU: ${sku}` }, { status: 400 })
    }
    if (product.stock < qty) {
      return NextResponse.json({ error: `${product.name} has only ${product.stock} in stock` }, { status: 400 })
    }
    const rawImg =
      (product.frontImage as { url?: string } | undefined)?.url ||
      (Array.isArray(product.images) ? (product.images[0] as { url?: string } | undefined)?.url : '') ||
      '/shop-placeholder.svg'
    lines.push({
      sku: product.sku,
      name: product.name,
      qty,
      priceNpr: Number(product.priceNpr) || 0,
      imageUrl: normalizeShopMediaUrl(rawImg),
    })
  }

  if (!lines.length) {
    return NextResponse.json({ error: 'Cart is empty' }, { status: 400 })
  }

  const subtotalNpr = lines.reduce((s, l) => s + l.qty * l.priceNpr, 0)
  const totalNpr = subtotalNpr
  const orderId = makeOrderId()

  for (const line of lines) {
    const updated = await ShopProduct.findOneAndUpdate(
      { sku: line.sku, stock: { $gte: line.qty } },
      { $inc: { stock: -line.qty } },
      { new: true }
    )
    if (!updated) {
      return NextResponse.json({ error: `Could not reserve stock for ${line.sku}` }, { status: 409 })
    }
  }

  const emailResult = await sendShopOrderEmail({
    orderId,
    name,
    email,
    phone,
    secondaryPhone,
    city,
    deliveryLocation,
    landmark,
    fulfillment,
    items: lines,
    subtotalNpr,
    totalNpr,
  })

  const order = await ShopOrder.create({
    orderId,
    email,
    name,
    phone,
    secondaryPhone,
    city,
    deliveryLocation,
    landmark,
    buyerPan,
    buyerAddress: composedAddress,
    notes,
    fulfillment,
    items: lines,
    subtotalNpr,
    totalNpr,
    status: 'pending_payment',
    resendId: emailResult.id || '',
    emailError: emailResult.error || '',
  })

  return NextResponse.json({
    success: true,
    orderId: order.orderId,
    totalNpr,
    emailSent: Boolean(emailResult.id),
    emailError: emailResult.error || null,
  })
}
