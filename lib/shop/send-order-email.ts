import { Resend } from 'resend'
import { formatNpr, SHOP_BRAND } from '@/lib/shop/constants'
import { shopPaymentQrBuffer } from '@/lib/shop/payment-qr'

export type OrderEmailItem = {
  sku: string
  name: string
  qty: number
  priceNpr: number
}

export type OrderEmailPayload = {
  orderId: string
  name: string
  email: string
  phone?: string
  fulfillment: string
  items: OrderEmailItem[]
  totalNpr: number
}

function escapeHtml(s: string) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export async function sendShopOrderEmail(order: OrderEmailPayload): Promise<{ id?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM || 'Nepatronix Shop <shop@nepatronix.org>'
  const notify = process.env.SHOP_NOTIFY_EMAIL || 'info@nepatronix.org'
  const base = process.env.NEXT_PUBLIC_BASE_URL || 'https://nepatronix.org'
  const payPage = `${base}/shop/order/${encodeURIComponent(order.orderId)}`

  if (!apiKey) {
    return { error: 'RESEND_API_KEY is not set' }
  }

  const qrPng = await shopPaymentQrBuffer(order.orderId)
  const rows = order.items
    .map(
      (item) => `<tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#020617;">${escapeHtml(item.name)}<br/><span style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#0a3d62;">${escapeHtml(item.sku)}</span></td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:center;color:#020617;">${item.qty}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#020617;">${formatNpr(item.priceNpr)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;color:#C1121F;">${formatNpr(item.priceNpr * item.qty)}</td>
      </tr>`
    )
    .join('')

  const html = `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e2e8f0;">
        <tr><td style="height:6px;background:${SHOP_BRAND.crimson};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:28px 32px 8px;text-align:center;">
          <img src="${base}/logo.png" alt="Nepatronix" width="96" height="96" style="display:block;margin:0 auto 12px;" />
          <p style="margin:0;font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:${SHOP_BRAND.crimson};font-weight:700;">Nepatronix Shop</p>
          <h1 style="margin:12px 0 0;font-size:22px;color:${SHOP_BRAND.ink};">Order ${escapeHtml(order.orderId)}</h1>
        </td></tr>
        <tr><td style="padding:8px 32px 20px;color:#475569;font-size:14px;line-height:1.55;">
          Hi ${escapeHtml(order.name)}, thank you for your order. Scan the QR below to pay, and include <strong>${escapeHtml(order.orderId)}</strong> in the payment remarks.
        </td></tr>
        <tr><td style="padding:0 32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
            <tr style="background:${SHOP_BRAND.ink};color:#ffffff;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;">
              <th align="left" style="padding:10px 12px;">Component</th>
              <th align="center" style="padding:10px 12px;">Qty</th>
              <th align="right" style="padding:10px 12px;">Price</th>
              <th align="right" style="padding:10px 12px;">Total</th>
            </tr>
            ${rows}
            <tr>
              <td colspan="3" style="padding:12px;text-align:right;font-weight:700;color:${SHOP_BRAND.ink};">Grand total</td>
              <td style="padding:12px;text-align:right;font-weight:800;color:${SHOP_BRAND.crimson};">${formatNpr(order.totalNpr)}</td>
            </tr>
          </table>
        </td></tr>
        <tr><td align="center" style="padding:8px 32px 24px;">
          <div style="display:inline-block;border:1px solid #e2e8f0;border-radius:16px;padding:16px 20px;">
            <img src="cid:pay-qr" width="220" height="220" alt="Payment QR" style="display:block;margin:0 auto;" />
            <p style="margin:10px 0 0;font-size:12px;color:${SHOP_BRAND.navy};">Scan to pay · include order ID in remarks</p>
          </div>
          <p style="margin:16px 0 0;font-size:13px;color:#475569;">
            Fulfillment: ${order.fulfillment === 'delivery' ? 'Delivery' : 'Pickup at Kupondole, Lalitpur'}<br/>
            Reply to this email with your payment screenshot.
          </p>
        </td></tr>
        <tr><td style="padding:16px 32px 28px;background:#f8fafc;color:${SHOP_BRAND.navy};font-size:12px;text-align:center;">
          Kupondole, Lalitpur, Nepal · ${notify}<br/>
          Excellence Through Innovation
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`

  const text = [
    `Nepatronix Shop — Order ${order.orderId}`,
    `Hi ${order.name},`,
    '',
    ...order.items.map((i) => `${i.qty} × ${i.name} (${i.sku}) — ${formatNpr(i.priceNpr * i.qty)}`),
    `Grand total: ${formatNpr(order.totalNpr)}`,
    '',
    `Pay and include ${order.orderId} in remarks.`,
    `Order page: ${payPage}`,
    'Pickup: Kupondole, Lalitpur, Nepal',
  ].join('\n')

  const resend = new Resend(apiKey)
  const { data, error } = await resend.emails.send({
    from,
    to: order.email,
    bcc: notify,
    replyTo: notify,
    subject: `Nepatronix order ${order.orderId} — ${formatNpr(order.totalNpr)}`,
    html,
    text,
    attachments: [
      {
        filename: 'nepatronix-payment-qr.png',
        content: qrPng,
        contentId: 'pay-qr',
      },
    ],
  })

  if (error) return { error: error.message }
  return { id: data?.id }
}
