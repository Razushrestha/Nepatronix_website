import { NextRequest, NextResponse } from 'next/server'
import { requireRole } from '@/lib/auth'
import { connectToDatabase } from '@/lib/mongodb'
import { ShopOrder } from '@/lib/models'
import { sendShopOrderEmail } from '@/lib/shop/send-order-email'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  const user = await requireRole(['admin', 'editor'])
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { ids } = await req.json().catch(() => ({ ids: [] }))
  if (!Array.isArray(ids) || !ids.length) {
    return NextResponse.json({ error: 'No order ids' }, { status: 400 })
  }

  await connectToDatabase()
  let sent = 0
  const errors: string[] = []

  for (const id of ids) {
    const order = await ShopOrder.findById(id)
    if (!order) continue
    const o = order as unknown as Record<string, unknown>
    const result = await sendShopOrderEmail({
      orderId: order.orderId,
      name: order.name,
      email: order.email,
      phone: order.phone,
      secondaryPhone: String(o.secondaryPhone || ''),
      city: String(o.city || ''),
      deliveryLocation: String(o.deliveryLocation || ''),
      landmark: String(o.landmark || ''),
      fulfillment: order.fulfillment,
      items: order.items.map((i) => ({
        sku: i.sku || '',
        name: i.name || '',
        qty: i.qty || 0,
        priceNpr: i.priceNpr || 0,
      })),
      totalNpr: order.totalNpr,
    })
    order.resendId = result.id || order.resendId
    order.emailError = result.error || ''
    await order.save()
    if (result.id) sent += 1
    else if (result.error) errors.push(`${order.orderId}: ${result.error}`)
  }

  return NextResponse.json({ success: true, sent, errors })
}
