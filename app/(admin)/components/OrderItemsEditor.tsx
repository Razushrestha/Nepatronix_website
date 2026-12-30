'use client'

import { useEffect, useState } from 'react'
import { formatNpr } from '@/lib/shop/constants'
import { adminInput } from './ui'

export type OrderItemRow = {
  sku?: string
  name?: string
  qty?: number
  priceNpr?: number
  imageUrl?: string
}

export type OrderBillingPatch = {
  items: OrderItemRow[]
  subtotalNpr: number
  discountType: 'amount' | 'percent'
  discountValue: number
  discountNpr: number
  vatEnabled: boolean
  vatPercent: number
  vatNpr: number
  totalNpr: number
  buyerPan?: string
  buyerAddress?: string
}

type CatalogSearchHit = {
  _id: string
  sku: string
  name: string
  priceNpr: number
  stock: number
  frontImage?: { url?: string }
}

const SELLER_PAN_STORAGE_KEY = 'npx-seller-vat-pan'

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100
}

function normalizeClientShopImg(raw?: string): string {
  const u = String(raw || '').trim()
  if (!u) return '/shop-placeholder.svg'
  const [p, q] = u.split('?')
  if (/^\/shop\/.+\.(jpe?g|png|webp|gif|svg)$/i.test(p)) {
    const served = `/api/shop-media/${p.slice('/shop/'.length)}`
    return q ? `${served}?${q}` : served
  }
  return u
}

/** Convert NPR number into South Asian English words (Crore, Lakh, Thousand) for Estimate / VAT bills */
function nprToWords(amount: number): string {
  const safe = Math.max(0, round2(amount))
  const rupees = Math.floor(safe)
  const paisa = Math.round((safe - rupees) * 100)

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ]
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

  function twoDigits(n: number): string {
    if (n === 0) return ''
    if (n < 20) return ones[n]
    const t = Math.floor(n / 10)
    const o = n % 10
    return `${tens[t]}${o ? ` ${ones[o]}` : ''}`
  }

  function threeDigits(n: number): string {
    const h = Math.floor(n / 100)
    const rem = n % 100
    if (h === 0) return twoDigits(rem)
    return `${ones[h]} Hundred${rem ? ` ${twoDigits(rem)}` : ''}`
  }

  function intToIndianWords(n: number): string {
    if (n === 0) return 'Zero'
    const parts: string[] = []
    const crore = Math.floor(n / 10000000)
    const lakh = Math.floor((n % 10000000) / 100000)
    const thousand = Math.floor((n % 100000) / 1000)
    const rest = n % 1000
    if (crore) parts.push(`${threeDigits(crore)} Crore`)
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`)
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`)
    if (rest) parts.push(threeDigits(rest))
    return parts.join(' ').trim()
  }

  let res = `Rupees ${intToIndianWords(rupees)}`
  if (paisa > 0) {
    res += ` and ${twoDigits(paisa)} Paisa`
  }
  return `${res} Only`
}

function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export default function OrderItemsEditor({
  orderData,
  onPatch,
}: {
  orderData: Record<string, unknown>
  onPatch: (patch: Partial<OrderBillingPatch>) => void
}) {
  const items: OrderItemRow[] = Array.isArray(orderData.items)
    ? (orderData.items as OrderItemRow[])
    : []
  const orderId = String(orderData.orderId || '')
  const discountType: 'amount' | 'percent' =
    orderData.discountType === 'percent' ? 'percent' : 'amount'
  const discountValue = Math.max(0, Number(orderData.discountValue) || 0)
  const vatEnabled = Boolean(orderData.vatEnabled)
  const vatPercent = Number(orderData.vatPercent) > 0 ? Number(orderData.vatPercent) : 13
  const buyerPan = String(orderData.buyerPan || '')
  const buyerAddress = String(orderData.buyerAddress || '')

  const [sellerPan, setSellerPan] = useState('')
  const [showPicker, setShowPicker] = useState(false)
  const [searchQ, setSearchQ] = useState('')
  const [searchHits, setSearchHits] = useState<CatalogSearchHit[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SELLER_PAN_STORAGE_KEY)
      if (saved) setSellerPan(saved)
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    if (!showPicker) return
    const q = searchQ.trim()
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await fetch(
          `/api/admin/collections/shopproducts?q=${encodeURIComponent(q)}&status=published&limit=8`,
          { credentials: 'same-origin' }
        )
        if (res.ok) {
          const j = await res.json()
          setSearchHits(Array.isArray(j.items) ? j.items : [])
        }
      } catch {
        /* ignore */
      } finally {
        setSearching(false)
      }
    }, 200)
    return () => clearTimeout(timer)
  }, [showPicker, searchQ])

  function computeTotals(
    nextItems: OrderItemRow[],
    nextDiscType = discountType,
    nextDiscVal = discountValue,
    nextVatEnabled = vatEnabled,
    nextVatPct = vatPercent
  ) {
    const subtotalNpr = round2(
      nextItems.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.priceNpr) || 0), 0)
    )
    const rawDiscount =
      nextDiscType === 'percent'
        ? subtotalNpr * (Math.min(100, Math.max(0, nextDiscVal)) / 100)
        : Math.max(0, nextDiscVal)
    const discountNpr = round2(Math.min(subtotalNpr, rawDiscount))
    const taxableNpr = round2(Math.max(0, subtotalNpr - discountNpr))
    const vatNpr = nextVatEnabled ? round2(taxableNpr * (nextVatPct / 100)) : 0
    const totalNpr = round2(taxableNpr + vatNpr)

    return {
      items: nextItems,
      subtotalNpr,
      discountType: nextDiscType,
      discountValue: nextDiscVal,
      discountNpr,
      vatEnabled: nextVatEnabled,
      vatPercent: nextVatPct,
      vatNpr,
      totalNpr,
    }
  }

  const live = computeTotals(items)
  const totalQty = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0)
  const taxableAmount = round2(Math.max(0, live.subtotalNpr - live.discountNpr))

  function updateItem(idx: number, patch: Partial<OrderItemRow>) {
    const next = items.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    onPatch(computeTotals(next))
  }

  function stepQty(idx: number, delta: number) {
    const current = Math.max(1, Math.floor(Number(items[idx]?.qty) || 1))
    const nextQty = Math.max(1, current + delta)
    updateItem(idx, { qty: nextQty })
  }

  function deleteItem(idx: number) {
    const next = items.filter((_, i) => i !== idx)
    onPatch(computeTotals(next))
  }

  function addCatalogProduct(hit: CatalogSearchHit) {
    const existingIdx = items.findIndex(
      (it) => String(it.sku || '').toUpperCase() === String(hit.sku || '').toUpperCase()
    )
    if (existingIdx >= 0) {
      stepQty(existingIdx, 1)
      return
    }
    const img = normalizeClientShopImg(hit.frontImage?.url)
    const next: OrderItemRow[] = [
      ...items,
      {
        sku: hit.sku,
        name: hit.name,
        qty: 1,
        priceNpr: Number(hit.priceNpr) || 0,
        imageUrl: img,
      },
    ]
    onPatch(computeTotals(next))
  }

  function addCustomRow() {
    const next: OrderItemRow[] = [
      ...items,
      {
        sku: `CUSTOM-${items.length + 1}`,
        name: 'Custom Component',
        qty: 1,
        priceNpr: 0,
        imageUrl: '/shop-placeholder.svg',
      },
    ]
    onPatch(computeTotals(next))
  }

  function openPrintWindow(docKind: 'estimate' | 'vat') {
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const isVat = docKind === 'vat'
    const billVatPct = vatPercent || 13
    const billTaxable = taxableAmount
    const billVatAmt = isVat ? round2(billTaxable * (billVatPct / 100)) : 0
    const billGrandTotal = isVat ? round2(billTaxable + billVatAmt) : billTaxable

    const dateStr = orderData.createdAt
      ? new Date(String(orderData.createdAt)).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })

    const buyerName = String(orderData.name || 'Walk-in / Online Customer')
    const buyerEmail = String(orderData.email || '')
    const buyerPhone = String(orderData.phone || '')
    const secondaryPhone = String(orderData.secondaryPhone || '')
    const city = String(orderData.city || '')
    const deliveryLoc = String(orderData.deliveryLocation || '')
    const landmark = String(orderData.landmark || '')
    const effectiveAddress =
      buyerAddress ||
      [deliveryLoc, landmark ? `Near ${landmark}` : '', city].filter(Boolean).join(', ')
    const fulfillment = 'Online Delivery (2-Day Doorstep)'

    const rowsHtml = items
      .map((it, idx) => {
        const qty = Number(it.qty) || 0
        const rate = Number(it.priceNpr) || 0
        const lineAmt = round2(qty * rate)
        const rawImg = normalizeClientShopImg(it.imageUrl)
        const absImg = rawImg.startsWith('http') ? rawImg : `${origin}${rawImg}`
        return `
          <tr>
            <td class="center">${idx + 1}</td>
            <td class="center">
              <img src="${escapeHtml(absImg)}" alt="" class="thumb" onerror="this.src='${origin}/shop-placeholder.svg'" />
            </td>
            <td>
              <div class="comp-name">${escapeHtml(it.name || 'Component')}</div>
              ${it.sku ? `<div class="comp-sku">SKU: ${escapeHtml(it.sku)}</div>` : ''}
            </td>
            <td class="center bold">${qty}</td>
            <td class="right">${escapeHtml(formatNpr(rate))}</td>
            <td class="right bold">${escapeHtml(formatNpr(lineAmt))}</td>
          </tr>
        `
      })
      .join('')

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${isVat ? 'VAT Bill (Tax Invoice)' : 'Estimate'} — ${escapeHtml(orderId || 'Order')}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Segoe UI', Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 12.5px;
      line-height: 1.45;
    }
    .toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding: 12px 20px;
      background: #0f172a;
      color: #fff;
    }
    .toolbar button {
      border: 0;
      border-radius: 8px;
      padding: 8px 16px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-print { background: #C1121F; color: #fff; }
    .btn-close { background: #334155; color: #fff; }
    @media print { .toolbar { display: none !important; } }

    .sheet {
      max-width: 800px;
      margin: 0 auto;
      padding: 20px 24px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #C1121F;
      padding-bottom: 14px;
      gap: 16px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .brand img {
      width: 58px;
      height: 58px;
      object-fit: contain;
    }
    .brand h1 {
      margin: 0;
      font-size: 18px;
      font-weight: 800;
      color: #020617;
    }
    .brand p {
      margin: 2px 0 0;
      font-size: 11.5px;
      color: #475569;
    }
    .doc-badge {
      text-align: right;
    }
    .doc-title {
      display: inline-block;
      background: ${isVat ? '#020617' : '#C1121F'};
      color: #ffffff;
      padding: 5px 12px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .doc-meta {
      margin-top: 8px;
      font-size: 12px;
      color: #334155;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      gap: 16px;
      margin-top: 16px;
      padding: 12px 14px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #f8fafc;
    }
    .meta-grid h3 {
      margin: 0 0 6px;
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
    }
    .meta-line {
      margin: 2px 0;
      font-size: 12px;
    }
    table.items {
      width: 100%;
      border-collapse: collapse;
      margin-top: 18px;
    }
    table.items th {
      background: #020617;
      color: #ffffff;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 9px 10px;
      text-align: left;
    }
    table.items td {
      padding: 8px 10px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: middle;
    }
    .thumb {
      width: 38px;
      height: 38px;
      object-fit: contain;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      background: #fff;
      padding: 2px;
    }
    .comp-name { font-weight: 600; color: #020617; }
    .comp-sku { font-size: 10.5px; color: #0a3d62; font-weight: 600; margin-top: 2px; }
    .center { text-align: center !important; }
    .right { text-align: right !important; }
    .bold { font-weight: 700; }

    .summary-wrap {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      margin-top: 16px;
    }
    .words-box {
      flex: 1;
      padding: 10px 12px;
      border: 1px dashed #cbd5e1;
      border-radius: 8px;
      background: #f8fafc;
      font-size: 12px;
    }
    .totals-table {
      width: 290px;
      border-collapse: collapse;
    }
    .totals-table td {
      padding: 6px 10px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 12.5px;
    }
    .totals-table tr.grand td {
      border-top: 2px solid #020617;
      border-bottom: 2px solid #020617;
      font-size: 14px;
      font-weight: 800;
      color: #C1121F;
      background: #fff5f5;
      padding: 9px 10px;
    }
    .signatures {
      display: flex;
      justify-content: space-between;
      margin-top: 52px;
      padding-top: 8px;
    }
    .sig-block {
      width: 210px;
      border-top: 1px solid #475569;
      padding-top: 6px;
      text-align: center;
      font-size: 11.5px;
      color: #334155;
    }
    .footer-note {
      margin-top: 22px;
      text-align: center;
      font-size: 11px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn-print" onclick="window.print()">Print / Save as PDF</button>
    <button class="btn-close" onclick="window.close()">Close</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <img src="${origin}/logo.png" alt="Nepatronix" />
        <div>
          <h1>Nepatronix Engineering Solution Pvt. Ltd.</h1>
          <p>Kupondole, Lalitpur, Bagmati, Nepal</p>
          <p>Phone: +977-9803661701 · Email: info@nepatronix.org · Web: nepatronix.org</p>
          ${sellerPan ? `<p><strong>Seller PAN / VAT No.: ${escapeHtml(sellerPan)}</strong></p>` : isVat ? `<p><strong>VAT Registered Tax Invoice</strong></p>` : ''}
        </div>
      </div>
      <div class="doc-badge">
        <span class="doc-title">${isVat ? 'Tax Invoice (VAT Bill)' : 'Estimate / Quotation'}</span>
        <div class="doc-meta">
          <div><strong>${isVat ? 'Invoice No.' : 'Estimate No.'}:</strong> ${escapeHtml(orderId || 'DRAFT')}</div>
          <div><strong>Date:</strong> ${escapeHtml(dateStr)}</div>
        </div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <h3>Billed To</h3>
        <div class="meta-line"><strong>${escapeHtml(buyerName)}</strong></div>
        ${effectiveAddress ? `<div class="meta-line">Address: ${escapeHtml(effectiveAddress)}</div>` : ''}
        ${buyerPhone ? `<div class="meta-line">Primary Phone: ${escapeHtml(buyerPhone)}${secondaryPhone ? ` · Secondary: ${escapeHtml(secondaryPhone)}` : ''}</div>` : ''}
        ${buyerEmail ? `<div class="meta-line">Email: ${escapeHtml(buyerEmail)}</div>` : ''}
        ${buyerPan ? `<div class="meta-line"><strong>Buyer PAN / VAT No.: ${escapeHtml(buyerPan)}</strong></div>` : ''}
      </div>
      <div>
        <h3>Order Details</h3>
        <div class="meta-line"><strong>Order Ref:</strong> ${escapeHtml(orderId || '—')}</div>
        <div class="meta-line"><strong>Fulfillment:</strong> ${escapeHtml(fulfillment)}</div>
        <div class="meta-line"><strong>Total Items:</strong> ${items.length} (${totalQty} pcs)</div>
        <div class="meta-line"><strong>Currency:</strong> NPR (Nepalese Rupee)</div>
      </div>
    </div>

    <table class="items">
      <thead>
        <tr>
          <th class="center" style="width:42px;">S.N.</th>
          <th class="center" style="width:56px;">Image</th>
          <th>Particulars / Component &amp; SKU</th>
          <th class="center" style="width:68px;">Qty</th>
          <th class="right" style="width:115px;">Rate (NPR)</th>
          <th class="right" style="width:125px;">Amount (NPR)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || '<tr><td colspan="6" class="center">No items</td></tr>'}
      </tbody>
    </table>

    <div class="summary-wrap">
      <div class="words-box">
        <div><strong>In Words:</strong> ${escapeHtml(nprToWords(billGrandTotal))}</div>
        ${
          orderData.notes
            ? `<div style="margin-top:6px;color:#475569;"><strong>Notes:</strong> ${escapeHtml(orderData.notes)}</div>`
            : ''
        }
      </div>

      <table class="totals-table">
        <tr>
          <td>Sub-Total (${totalQty} pcs)</td>
          <td class="right bold">${escapeHtml(formatNpr(live.subtotalNpr))}</td>
        </tr>
        ${
          live.discountNpr > 0
            ? `<tr>
                <td>Discount ${discountType === 'percent' ? `(${discountValue}%)` : ''}</td>
                <td class="right" style="color:#15803d;">− ${escapeHtml(formatNpr(live.discountNpr))}</td>
              </tr>`
            : ''
        }
        ${
          isVat
            ? `<tr>
                <td><strong>Taxable Amount</strong></td>
                <td class="right bold">${escapeHtml(formatNpr(billTaxable))}</td>
              </tr>
              <tr>
                <td>VAT (${billVatPct}%)</td>
                <td class="right bold">+ ${escapeHtml(formatNpr(billVatAmt))}</td>
              </tr>`
            : ''
        }
        <tr class="grand">
          <td>${isVat ? 'Grand Total (Incl. VAT)' : 'Estimated Total'}</td>
          <td class="right">${escapeHtml(formatNpr(billGrandTotal))}</td>
        </tr>
      </table>
    </div>

    <div class="signatures">
      <div class="sig-block">Customer / Receiver Signature</div>
      <div class="sig-block">For Nepatronix Engineering Solution Pvt. Ltd.<br/>(Authorized Signatory)</div>
    </div>

    <div class="footer-note">
      ${
        isVat
          ? 'Thank you for your business! Please retain this VAT Tax Invoice for your accounting records.'
          : 'Note: This is an estimate / proforma quotation only and is not a VAT tax invoice.'
      }
    </div>
  </div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 350);
    });
  </script>
</body>
</html>`

    const win = window.open('', '_blank', 'width=920,height=860')
    if (!win) {
      alert('Please allow pop-ups in your browser to print the bill.')
      return
    }
    win.document.open()
    win.document.write(html)
    win.document.close()
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 overflow-hidden">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Ordered Components</h3>
          <p className="text-xs text-slate-500">
            {items.length} component{items.length === 1 ? '' : 's'} · {totalQty} total unit{totalQty === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPicker((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {showPicker ? 'Close catalog search' : '+ Add component'}
          </button>

          <button
            type="button"
            onClick={() => openPrintWindow('estimate')}
            disabled={items.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0a3d62]/30 bg-[#0a3d62]/5 px-3 py-1.5 text-xs font-semibold text-[#0a3d62] hover:bg-[#0a3d62]/10 disabled:opacity-40"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6v-8z" />
            </svg>
            Print Estimate
          </button>

          <button
            type="button"
            onClick={() => openPrintWindow('vat')}
            disabled={items.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#020617] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
            </svg>
            Print VAT Bill
          </button>

          {orderId && (
            <a
              href={`/shop/order/${encodeURIComponent(orderId)}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Customer page ↗
            </a>
          )}
        </div>
      </div>

      {/* Add Component Catalog Picker */}
      {showPicker && (
        <div className="border-b border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search shop catalog by component name or SKU to add…"
              className={`${adminInput} flex-1 min-w-[220px] !py-1.5 text-xs`}
            />
            <button
              type="button"
              onClick={addCustomRow}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              + Custom row
            </button>
          </div>
          {searching ? (
            <p className="text-xs text-slate-400">Searching components…</p>
          ) : searchHits.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {searchHits.map((hit) => {
                const thumb = normalizeClientShopImg(hit.frontImage?.url)
                return (
                  <button
                    key={hit._id}
                    type="button"
                    onClick={() => addCatalogProduct(hit)}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 text-left hover:border-[#C1121F] hover:shadow-sm transition"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumb}
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-lg border border-slate-100 bg-white object-contain p-1"
                      onError={(e) => {
                        e.currentTarget.src = '/shop-placeholder.svg'
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900">{hit.name}</p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#0a3d62]">
                        {hit.sku} · {hit.stock} in stock
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-[#C1121F]/10 px-2 py-1 text-xs font-bold text-[#C1121F]">
                      + {formatNpr(hit.priceNpr)}
                    </span>
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400">No matching published products found.</p>
          )}
        </div>
      )}

      {/* Items Table */}
      {items.length === 0 ? (
        <div className="px-4 py-10 text-center text-sm text-slate-500">
          No components in this order. Click{' '}
          <button
            type="button"
            onClick={() => setShowPicker(true)}
            className="font-semibold text-[#C1121F] hover:underline"
          >
            + Add component
          </button>{' '}
          to add items from the catalog.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-3 py-2.5 w-9 text-center">#</th>
                <th className="px-2 py-2.5 w-14">Image</th>
                <th className="px-3 py-2.5">Component Name &amp; SKU</th>
                <th className="px-3 py-2.5 text-right">Unit Price (NPR)</th>
                <th className="px-3 py-2.5 text-center">Qty</th>
                <th className="px-3 py-2.5 text-right">Line Amount</th>
                <th className="px-3 py-2.5 w-12 text-center">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 bg-white">
              {items.map((item, idx) => {
                const qty = Math.max(1, Math.floor(Number(item.qty) || 1))
                const price = Number(item.priceNpr) || 0
                const lineTotal = round2(qty * price)
                const imgSrc = normalizeClientShopImg(item.imageUrl)
                const isCustom = String(item.sku || '').startsWith('CUSTOM-')

                return (
                  <tr key={`${item.sku || 'item'}-${idx}`} className="hover:bg-slate-50/60">
                    <td className="px-3 py-3 text-center text-xs font-medium text-slate-400">{idx + 1}</td>
                    <td className="px-2 py-2.5">
                      <div className="h-12 w-12 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 flex items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imgSrc}
                          alt={item.name || 'Component'}
                          className="h-full w-full object-contain"
                          onError={(e) => {
                            if (e.currentTarget.dataset.fb === '1') return
                            e.currentTarget.dataset.fb = '1'
                            e.currentTarget.src = '/shop-placeholder.svg'
                          }}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-3 min-w-[200px]">
                      {isCustom ? (
                        <div className="space-y-1">
                          <input
                            type="text"
                            value={item.name || ''}
                            onChange={(e) => updateItem(idx, { name: e.target.value })}
                            placeholder="Component name"
                            className={`${adminInput} !py-1 text-xs font-semibold`}
                          />
                          <input
                            type="text"
                            value={item.sku || ''}
                            onChange={(e) => updateItem(idx, { sku: e.target.value.toUpperCase() })}
                            placeholder="SKU"
                            className={`${adminInput} !py-1 text-[11px] uppercase`}
                          />
                        </div>
                      ) : (
                        <div>
                          <p className="font-semibold text-slate-900">{item.name || 'Unnamed component'}</p>
                          {item.sku ? (
                            <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#0a3d62]">
                              SKU: {item.sku}
                            </p>
                          ) : null}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.priceNpr ?? 0}
                        onChange={(e) => updateItem(idx, { priceNpr: Math.max(0, Number(e.target.value) || 0) })}
                        aria-label={`Unit price for ${item.name || 'component'}`}
                        className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right text-xs font-semibold text-slate-800 focus:border-[#C1121F] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                        <button
                          type="button"
                          onClick={() => stepQty(idx, -1)}
                          disabled={qty <= 1}
                          aria-label="Decrease quantity"
                          className="h-7 w-7 flex items-center justify-center text-sm font-bold text-slate-600 hover:bg-slate-100 hover:text-[#C1121F] disabled:opacity-35 rounded-l-lg"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={1}
                          value={qty}
                          onChange={(e) =>
                            updateItem(idx, { qty: Math.max(1, Math.floor(Number(e.target.value) || 1)) })
                          }
                          aria-label="Quantity"
                          className="h-7 w-12 border-x border-slate-200 text-center text-xs font-bold text-slate-900 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          onClick={() => stepQty(idx, 1)}
                          aria-label="Increase quantity"
                          className="h-7 w-7 flex items-center justify-center text-sm font-bold text-slate-600 hover:bg-slate-100 hover:text-emerald-700 rounded-r-lg"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap font-bold text-[#C1121F]">
                      {formatNpr(lineTotal)}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => deleteItem(idx)}
                        title="Remove component from order"
                        aria-label={`Remove ${item.name || 'component'}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-100 bg-red-50/70 text-red-600 hover:bg-red-100 hover:text-red-700 transition"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Billing Details (PAN/Address) + Discount & VAT Calculation Footer */}
      <div className="border-t border-slate-200 bg-slate-50 p-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: PAN / Billing metadata for VAT Bill */}
          <div className="lg:col-span-6 space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Invoice / VAT Bill Details (Optional)
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Buyer PAN / VAT No.
                </label>
                <input
                  type="text"
                  value={buyerPan}
                  onChange={(e) => onPatch({ buyerPan: e.target.value })}
                  placeholder="e.g. 609XXXXXX"
                  className={`${adminInput} !py-1.5 text-xs`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Our Seller PAN / VAT No.
                </label>
                <input
                  type="text"
                  value={sellerPan}
                  onChange={(e) => {
                    setSellerPan(e.target.value)
                    try {
                      localStorage.setItem(SELLER_PAN_STORAGE_KEY, e.target.value)
                    } catch {
                      /* ignore */
                    }
                  }}
                  placeholder="Saved for VAT invoices"
                  className={`${adminInput} !py-1.5 text-xs`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Buyer Billing Address
                </label>
                <input
                  type="text"
                  value={buyerAddress}
                  onChange={(e) => onPatch({ buyerAddress: e.target.value })}
                  placeholder="e.g. Kathmandu, Nepal"
                  className={`${adminInput} !py-1.5 text-xs`}
                />
              </div>
            </div>
          </div>

          {/* Right: Subtotal, Discount, VAT, Grand Total */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-slate-700">
              <span>
                Sub-Total <span className="text-xs text-slate-400">({totalQty} pcs)</span>
              </span>
              <span className="font-semibold text-slate-900">{formatNpr(live.subtotalNpr)}</span>
            </div>

            {/* Discount Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-700">Discount</span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => onPatch(computeTotals(items, 'amount', discountValue, vatEnabled, vatPercent))}
                    className={`rounded-md px-2 py-0.5 font-semibold transition ${
                      discountType === 'amount'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    NPR
                  </button>
                  <button
                    type="button"
                    onClick={() => onPatch(computeTotals(items, 'percent', discountValue, vatEnabled, vatPercent))}
                    className={`rounded-md px-2 py-0.5 font-semibold transition ${
                      discountType === 'percent'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    %
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  max={discountType === 'percent' ? 100 : undefined}
                  step="any"
                  value={discountValue || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0)
                    onPatch(computeTotals(items, discountType, val, vatEnabled, vatPercent))
                  }}
                  className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right text-xs font-semibold text-slate-800 focus:border-[#C1121F] focus:outline-none"
                />
              </div>
              <span className={`font-semibold ${live.discountNpr > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                − {formatNpr(live.discountNpr)}
              </span>
            </div>

            {live.discountNpr > 0 && (
              <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-2 text-xs text-slate-600">
                <span className="font-medium">Net / Taxable Amount</span>
                <span className="font-semibold text-slate-900">{formatNpr(taxableAmount)}</span>
              </div>
            )}

            {/* VAT Toggle Row */}
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={vatEnabled}
                  onChange={(e) =>
                    onPatch(computeTotals(items, discountType, discountValue, e.target.checked, vatPercent))
                  }
                  className="h-4 w-4 rounded accent-[#C1121F]"
                />
                <span>Include 13% VAT in Order Total</span>
              </label>
              <span className={`font-semibold ${vatEnabled ? 'text-slate-900' : 'text-slate-400'}`}>
                + {formatNpr(live.vatNpr)}
              </span>
            </div>

            {/* Grand Total Row */}
            <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
              <div>
                <span className="text-base font-bold text-slate-900">Total Amount</span>
                <span className="ml-2 text-xs font-medium text-slate-500">({totalQty} pcs)</span>
              </div>
              <span className="text-lg font-extrabold text-[#C1121F]">{formatNpr(live.totalNpr)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
