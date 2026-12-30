import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'
import QRCode from 'qrcode'

export const SHOP_PAYMENT_ACCOUNTS = {
  esewa: {
    label: 'eSewa Wallet',
    accountName: 'Raju Shrestha',
    esewaId: '9803661701',
    qrPublicUrl: '/api/shop-media/pay/shop-qr-esewa.png',
    qrFilePath: 'public/shop-qr-esewa.png',
  },
  bank: {
    label: 'Global IME Bank',
    bankName: 'Global IME Bank Ltd',
    accountName: 'NEPATRONIX TECHNOLOGY PRIVATE LIMITED',
    accountNumber: '02801010013615',
    logoPublicUrl: '/api/shop-media/pay/shop-logo-global-ime.png',
    qrPublicUrl: '/api/shop-media/pay/shop-qr-global-ime.png',
    qrFilePath: 'public/shop-qr-global-ime.png',
  },
} as const

export function shopPaymentPayload(orderId: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_URL || 'https://nepatronix.org'
  return process.env.SHOP_PAYMENT_QR_PAYLOAD || `${base}/shop/order/${encodeURIComponent(orderId)}`
}

export function loadStaticQrBuffer(kind: 'esewa' | 'bank'): Buffer | null {
  const rel = SHOP_PAYMENT_ACCOUNTS[kind].qrFilePath
  const full = resolve(process.cwd(), rel)
  if (existsSync(full)) {
    return readFileSync(full)
  }
  return null
}

export async function shopPaymentQrDataUrl(orderId: string): Promise<string> {
  const bankBuf = loadStaticQrBuffer('bank')
  if (bankBuf) {
    return `data:image/png;base64,${bankBuf.toString('base64')}`
  }
  return QRCode.toDataURL(shopPaymentPayload(orderId), { type: 'image/png', width: 360, margin: 1 })
}

export async function shopPaymentQrBuffer(orderId: string): Promise<Buffer> {
  const bankBuf = loadStaticQrBuffer('bank')
  if (bankBuf) return bankBuf
  return QRCode.toBuffer(shopPaymentPayload(orderId), { type: 'png', width: 360, margin: 1 })
}
