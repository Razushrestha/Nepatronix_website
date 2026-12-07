import QRCode from 'qrcode'

export function shopPaymentPayload(orderId: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_URL || 'https://nepatronix.org'
  return process.env.SHOP_PAYMENT_QR_PAYLOAD || `${base}/shop/order/${encodeURIComponent(orderId)}`
}

export async function shopPaymentQrDataUrl(orderId: string): Promise<string> {
  return QRCode.toDataURL(shopPaymentPayload(orderId), { type: 'image/png', width: 360, margin: 1 })
}

export async function shopPaymentQrBuffer(orderId: string): Promise<Buffer> {
  return QRCode.toBuffer(shopPaymentPayload(orderId), { type: 'png', width: 360, margin: 1 })
}
