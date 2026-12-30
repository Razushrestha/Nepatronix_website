import Link from "next/link";
import { notFound } from "next/navigation";
import { formatNpr, SHOP_ORDER_STATUSES } from "@/lib/shop/constants";
import { getPublicOrder } from "@/lib/shop/queries";
import { SHOP_PAYMENT_ACCOUNTS } from "@/lib/shop/payment-qr";
import { ShopImage } from "../../ShopImage";
import { OrderPaymentCards } from "./OrderPaymentCards";

export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const order = await getPublicOrder(orderId);
  if (!order) notFound();
  const items = order.items as {
    name?: string;
    sku?: string;
    qty?: number;
    priceNpr?: number;
    imageUrl?: string;
  }[];
  const totalQty = items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const computedSubtotal = items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.priceNpr) || 0),
    0
  );
  const subtotalNpr = order.subtotalNpr ?? computedSubtotal;
  const discountNpr = order.discountNpr || 0;
  const vatNpr = order.vatEnabled ? order.vatNpr || 0 : 0;
  const statusLabel =
    SHOP_ORDER_STATUSES.find((s) => s.value === order.status)?.label || order.status.replace(/_/g, " ");

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#C1121F]">Order received</p>
          <h1 className="mt-1.5 text-3xl font-bold text-[#020617]">{order.orderId}</h1>
        </div>
        <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1 text-xs font-semibold capitalize text-amber-800">
          {statusLabel}
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        {order.emailSent
          ? `A copy of your order summary and payment QRs has also been emailed to ${order.email}.`
          : `Your order has been recorded! Scan either our Global IME Bank QR or eSewa QR below to complete payment, and include ${order.orderId} in the payment remarks.`}
      </p>

      {/* Dual Payment QRs (Global IME Bank + eSewa) */}
      <OrderPaymentCards
        orderId={order.orderId}
        totalNpr={order.totalNpr}
        esewa={SHOP_PAYMENT_ACCOUNTS.esewa}
        bank={SHOP_PAYMENT_ACCOUNTS.bank}
      />

      {/* Buyer, Contacts & Delivery Location / Landmark Summary */}
      <div className="mt-8 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm sm:grid-cols-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Buyer &amp; Contacts</p>
          <p className="mt-1 font-bold text-[#020617]">{order.name}</p>
          <p className="text-xs text-slate-600">{order.email}</p>
          {order.phone ? (
            <p className="mt-1 text-xs text-slate-700">
              <span className="font-semibold">Primary:</span> {order.phone}
            </p>
          ) : null}
          {order.secondaryPhone ? (
            <p className="text-xs text-slate-700">
              <span className="font-semibold">Secondary:</span> {order.secondaryPhone}
            </p>
          ) : null}
          {order.buyerPan ? <p className="mt-1 text-xs text-slate-500">PAN/VAT: {order.buyerPan}</p> : null}
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Delivery Location &amp; Landmark
          </p>
          <p className="mt-1 font-bold text-[#020617]">2-Day Online Doorstep Delivery</p>
          {order.city ? (
            <p className="mt-0.5 text-xs text-slate-700">
              <span className="font-semibold">City:</span> {order.city}
            </p>
          ) : null}
          {order.deliveryLocation ? (
            <p className="text-xs text-slate-700">
              <span className="font-semibold">Location:</span> {order.deliveryLocation}
            </p>
          ) : null}
          {order.landmark ? (
            <p className="text-xs text-[#0a3d62]">
              <span className="font-semibold">Landmark:</span> {order.landmark}
            </p>
          ) : null}
          {!order.deliveryLocation && order.buyerAddress ? (
            <p className="text-xs text-slate-600">{order.buyerAddress}</p>
          ) : null}
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Order Total</p>
          <p className="mt-1 font-semibold text-[#020617]">
            {items.length} component{items.length === 1 ? "" : "s"} ({totalQty} pcs)
          </p>
          <p className="mt-0.5 text-lg font-extrabold text-[#C1121F]">{formatNpr(order.totalNpr)}</p>
        </div>
      </div>

      {/* Ordered Components Table */}
      <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h2 className="text-sm font-semibold text-[#020617]">Ordered Components</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-2.5 w-16">Image</th>
                <th className="px-4 py-2.5">Component</th>
                <th className="px-4 py-2.5 text-right">Unit Price</th>
                <th className="px-4 py-2.5 text-center">Qty</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, i) => {
                const qty = Number(item.qty) || 0;
                const unitPrice = Number(item.priceNpr) || 0;
                const lineTotal = qty * unitPrice;
                return (
                  <tr key={`${item.sku || "item"}-${i}`}>
                    <td className="px-4 py-3">
                      <div className="relative h-12 w-12 overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <ShopImage
                          src={item.imageUrl || "/shop-placeholder.svg"}
                          alt={item.name || "Component"}
                          fill
                          className="object-contain p-1.5"
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#020617]">{item.name || "Component"}</p>
                      {item.sku ? (
                        <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#0a3d62]">
                          SKU: {item.sku}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap text-slate-700">
                      {formatNpr(unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <span className="inline-flex min-w-[2rem] items-center justify-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-[#020617]">
                        {qty}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap font-semibold text-[#C1121F]">
                      {formatNpr(lineTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              {(discountNpr > 0 || vatNpr > 0 || Math.abs(order.totalNpr - subtotalNpr) > 0.01) && (
                <tr className="border-t border-slate-200 bg-slate-50/70 text-xs text-slate-600">
                  <td colSpan={3} className="px-4 py-2 text-right font-medium">
                    Sub-Total
                  </td>
                  <td className="px-4 py-2 text-center font-semibold">{totalQty} pcs</td>
                  <td className="px-4 py-2 text-right font-semibold text-[#020617]">
                    {formatNpr(subtotalNpr)}
                  </td>
                </tr>
              )}
              {discountNpr > 0 ? (
                <tr className="border-t border-slate-100 bg-slate-50/70 text-xs text-emerald-700">
                  <td colSpan={4} className="px-4 py-2 text-right font-medium">
                    Discount {order.discountType === "percent" ? `(${order.discountValue}%)` : ""}
                  </td>
                  <td className="px-4 py-2 text-right font-semibold">− {formatNpr(discountNpr)}</td>
                </tr>
              ) : null}
              {vatNpr > 0 ? (
                <tr className="border-t border-slate-100 bg-slate-50/70 text-xs text-slate-700">
                  <td colSpan={4} className="px-4 py-2 text-right font-medium">
                    VAT ({order.vatPercent}%)
                  </td>
                  <td className="px-4 py-2 text-right font-semibold">+ {formatNpr(vatNpr)}</td>
                </tr>
              ) : null}
              <tr className="border-t border-slate-200 bg-slate-50">
                <td colSpan={3} className="px-4 py-3 text-right text-base font-bold text-[#020617]">
                  Total Amount
                </td>
                <td className="px-4 py-3 text-center text-xs font-bold text-slate-600">{totalQty} pcs</td>
                <td className="px-4 py-3 text-right text-lg font-bold text-[#C1121F] whitespace-nowrap">
                  {formatNpr(order.totalNpr)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {order.notes ? (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <span className="font-semibold text-[#020617]">Order notes:</span> {order.notes}
        </div>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-500 print:hidden">
        <p>Questions? Call +977-9803661701 or email info@nepatronix.org.</p>
        <Link href="/shop" className="font-semibold text-[#C1121F] hover:underline">
          Continue shopping →
        </Link>
      </div>
    </div>
  );
}
