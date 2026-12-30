import nodemailer from 'nodemailer'
import { Resend } from 'resend'
import { formatNpr, SHOP_BRAND } from '@/lib/shop/constants'
import { loadStaticQrBuffer, SHOP_PAYMENT_ACCOUNTS, shopPaymentQrBuffer } from '@/lib/shop/payment-qr'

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
  secondaryPhone?: string
  city?: string
  deliveryLocation?: string
  landmark?: string
  fulfillment: string
  items: OrderEmailItem[]
  subtotalNpr?: number
  discountNpr?: number
  vatNpr?: number
  totalNpr: number
}

function escapeHtml(s: string) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function getSmtpConfig() {
  const user = (process.env.SMTP_USER || process.env.GMAIL_USER || '').trim()
  const pass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').trim()
  if (!user || !pass) return null
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim()
  const port = Number(process.env.SMTP_PORT) || 465
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : port === 465
  const from =
    (process.env.SMTP_FROM || process.env.RESEND_FROM || '').trim() ||
    `Nepatronix Shop <${user}>`
  return { host, port, secure, user, pass, from }
}

export async function sendShopOrderEmail(
  order: OrderEmailPayload
): Promise<{ id?: string; adminNotified?: boolean; error?: string }> {
  const notify = process.env.SHOP_NOTIFY_EMAIL || 'info@nepatronix.org'
  const base = process.env.NEXT_PUBLIC_BASE_URL || 'https://nepatronix.org'
  const payPage = `${base}/shop/order/${encodeURIComponent(order.orderId)}`

  const bankQr = loadStaticQrBuffer('bank') || (await shopPaymentQrBuffer(order.orderId))
  const esewaQr = loadStaticQrBuffer('esewa')

  const deliveryLines = [
    order.city ? `City / District: ${escapeHtml(order.city)}` : '',
    order.deliveryLocation ? `Delivery Location: ${escapeHtml(order.deliveryLocation)}` : '',
    order.landmark ? `Nearest Landmark: ${escapeHtml(order.landmark)}` : '',
  ].filter(Boolean)

  const contactSummary = [
    order.phone ? `Primary: ${escapeHtml(order.phone)}` : '',
    order.secondaryPhone ? `Secondary: ${escapeHtml(order.secondaryPhone)}` : '',
  ]
    .filter(Boolean)
    .join(' · ')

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
      <table role="presentation" width="620" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
        <tr><td style="height:6px;background:${SHOP_BRAND.crimson};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:28px 32px 8px;text-align:center;">
          <img src="${base}/logo.png" alt="Nepatronix" width="72" height="72" style="display:block;margin:0 auto 10px;object-fit:contain;" />
          <p style="margin:0;font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:${SHOP_BRAND.crimson};font-weight:700;">Nepatronix Shop</p>
          <h1 style="margin:10px 0 0;font-size:22px;color:${SHOP_BRAND.ink};">Order ${escapeHtml(order.orderId)}</h1>
        </td></tr>
        <tr><td style="padding:8px 32px 16px;color:#475569;font-size:14px;line-height:1.55;">
          Hi <strong>${escapeHtml(order.name)}</strong>, thank you for your order! Scan either our <strong>Global IME Bank</strong> or <strong>eSewa</strong> QR below to complete payment of <strong>${formatNpr(order.totalNpr)}</strong>, and include <strong>${escapeHtml(order.orderId)}</strong> in the payment remarks.
        </td></tr>
        <tr><td style="padding:0 32px 16px;">
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 16px;font-size:13px;color:#334155;line-height:1.6;">
            <div><strong>Contact:</strong> ${contactSummary || escapeHtml(order.email)}</div>
            <div><strong>Fulfillment:</strong> 2-Day Online Doorstep Delivery</div>
            ${deliveryLines.map((l) => `<div>${l}</div>`).join('')}
          </div>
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
              <td colspan="3" style="padding:12px;text-align:right;font-weight:700;color:${SHOP_BRAND.ink};">Grand Total</td>
              <td style="padding:12px;text-align:right;font-weight:800;color:${SHOP_BRAND.crimson};">${formatNpr(order.totalNpr)}</td>
            </tr>
          </table>
        </td></tr>
        <tr><td align="center" style="padding:8px 32px 24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td align="center" valign="top" style="padding:6px;">
                <div style="border:1px solid #e2e8f0;border-radius:14px;padding:14px;">
                  <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#0a3d62;">Global IME Bank QR</p>
                  <img src="cid:bank-qr" width="190" height="190" alt="Global IME Bank QR" style="display:block;margin:0 auto;" />
                  <p style="margin:8px 0 0;font-size:11px;color:#334155;line-height:1.45;">
                    <strong>${SHOP_PAYMENT_ACCOUNTS.bank.accountName}</strong><br/>
                    A/C: ${SHOP_PAYMENT_ACCOUNTS.bank.accountNumber}
                  </p>
                </div>
              </td>
              ${
                esewaQr
                  ? `<td align="center" valign="top" style="padding:6px;">
                      <div style="border:1px solid #bbf7d0;border-radius:14px;padding:14px;background:#f0fdf4;">
                        <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#15803d;">eSewa Wallet QR</p>
                        <img src="cid:esewa-qr" width="190" height="190" alt="eSewa QR" style="display:block;margin:0 auto;" />
                        <p style="margin:8px 0 0;font-size:11px;color:#334155;line-height:1.45;">
                          <strong>${SHOP_PAYMENT_ACCOUNTS.esewa.accountName}</strong><br/>
                          eSewa ID: ${SHOP_PAYMENT_ACCOUNTS.esewa.esewaId}
                        </p>
                      </div>
                    </td>`
                  : ''
              }
            </tr>
          </table>
          <p style="margin:14px 0 0;font-size:13px;color:#475569;">
            Include <strong>${escapeHtml(order.orderId)}</strong> in remarks and reply to this email (or WhatsApp <strong>+977-9803661701</strong>) with your payment screenshot.<br/>
            <a href="${payPage}" style="color:${SHOP_BRAND.crimson};font-weight:600;">View your live order page</a>
          </p>
        </td></tr>
        <tr><td style="padding:16px 32px 24px;background:#f8fafc;color:${SHOP_BRAND.navy};font-size:12px;text-align:center;">
          Nepatronix Engineering Solution Pvt. Ltd. · Kupondole, Lalitpur, Nepal · ${notify}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`

  const text = [
    `Nepatronix Shop — Order ${order.orderId}`,
    `Hi ${order.name},`,
    '',
    `Contact: ${[order.phone, order.secondaryPhone].filter(Boolean).join(' / ') || order.email}`,
    `Fulfillment: 2-Day Online Doorstep Delivery`,
    ...(order.city ? [`City: ${order.city}`] : []),
    ...(order.deliveryLocation ? [`Delivery Location: ${order.deliveryLocation}`] : []),
    ...(order.landmark ? [`Nearest Landmark: ${order.landmark}`] : []),
    '',
    ...order.items.map((i) => `${i.qty} × ${i.name} (${i.sku}) — ${formatNpr(i.priceNpr * i.qty)}`),
    `Grand total: ${formatNpr(order.totalNpr)}`,
    '',
    `Global IME Bank: ${SHOP_PAYMENT_ACCOUNTS.bank.accountName} (A/C ${SHOP_PAYMENT_ACCOUNTS.bank.accountNumber})`,
    `eSewa: ${SHOP_PAYMENT_ACCOUNTS.esewa.accountName} (${SHOP_PAYMENT_ACCOUNTS.esewa.esewaId})`,
    `Include ${order.orderId} in payment remarks.`,
    `Order page: ${payPage}`,
  ].join('\n')

  const subject = `Nepatronix order ${order.orderId} — ${formatNpr(order.totalNpr)}`

  // 1) Try Nodemailer SMTP / Gmail App Password first if configured
  const smtp = getSmtpConfig()
  if (smtp) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: { user: smtp.user, pass: smtp.pass },
      })
      const info = await transporter.sendMail({
        from: smtp.from,
        to: order.email,
        bcc: notify,
        replyTo: notify,
        subject,
        html,
        text,
        attachments: [
          {
            filename: 'global-ime-bank-qr.png',
            content: bankQr,
            cid: 'bank-qr',
          },
          ...(esewaQr
            ? [
                {
                  filename: 'esewa-qr.png',
                  content: esewaQr,
                  cid: 'esewa-qr',
                },
              ]
            : []),
        ],
      })
      return { id: info.messageId || `smtp-${Date.now()}` }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SMTP send failed'
      console.error('SMTP order email error:', msg)
      // Fall through to Resend if configured, else return SMTP error
      if (!process.env.RESEND_API_KEY) {
        return { error: `SMTP error: ${msg}` }
      }
    }
  }

  // 2) Try Resend API if RESEND_API_KEY is configured
  const apiKey = (process.env.RESEND_API_KEY || '').trim()
  if (apiKey) {
    try {
      const from = process.env.RESEND_FROM || 'Nepatronix Shop <shop@nepatronix.org>'
      const resend = new Resend(apiKey)
      const { data, error } = await resend.emails.send({
        from,
        to: order.email,
        bcc: notify,
        replyTo: notify,
        subject,
        html,
        text,
        attachments: [
          {
            filename: 'global-ime-bank-qr.png',
            content: bankQr,
            contentId: 'bank-qr',
          },
          ...(esewaQr
            ? [
                {
                  filename: 'esewa-qr.png',
                  content: esewaQr,
                  contentId: 'esewa-qr',
                },
              ]
            : []),
        ],
      })
      if (error) return { error: `Resend error: ${error.message}` }
      return { id: data?.id }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Resend request failed' }
    }
  }

  // 3) Fallback: Send instant admin notification via Web3Forms if WEB3FORMS_KEY is present
  let adminNotified = false
  const web3Key = (process.env.WEB3FORMS_KEY || '').trim()
  if (web3Key) {
    try {
      const wRes = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'Mozilla/5.0 NepatronixShop/1.0',
        },
        body: JSON.stringify({
          access_key: web3Key,
          subject: `🛒 New Shop Order ${order.orderId} — ${formatNpr(order.totalNpr)}`,
          from_name: 'Nepatronix Shop',
          replyto: order.email,
          'Order ID': order.orderId,
          'Customer Name': order.name,
          'Customer Email': order.email,
          'Primary Phone': order.phone || '—',
          'Secondary Phone': order.secondaryPhone || '—',
          Fulfillment: 'Online Delivery (2 Days)',
          City: order.city || '—',
          'Delivery Location': order.deliveryLocation || '—',
          'Nearest Landmark': order.landmark || '—',
          Items: order.items
            .map((i) => `${i.qty}x ${i.name} (${i.sku}) @ ${formatNpr(i.priceNpr)}`)
            .join(' | '),
          'Total Amount': formatNpr(order.totalNpr),
          'Order Page': payPage,
        }),
      })
      const wJson = await wRes.json().catch(() => null)
      if (wRes.ok && wJson?.success) {
        adminNotified = true
      }
    } catch {
      /* ignore fallback error */
    }
  }

  return {
    adminNotified,
    error: 'Configure SMTP_USER & SMTP_PASS (Gmail App Password) or RESEND_API_KEY in .env.local to email customers directly',
  }
}
