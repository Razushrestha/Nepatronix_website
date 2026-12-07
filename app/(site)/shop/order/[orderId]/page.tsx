import Link from "next/link";
import { notFound } from "next/navigation";
import { formatNpr } from "@/lib/shop/constants";
import { getPublicOrder } from "@/lib/shop/queries";
import { shopPaymentQrDataUrl } from "@/lib/shop/payment-qr";

export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const order = await getPublicOrder(orderId);
  if (!order) notFound();
  const items = order.items as { name?: string; sku?: string; qty?: number; priceNpr?: number }[];
  const qr = await shopPaymentQrDataUrl(order.orderId);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#C1121F]">Order received</p>
      <h1 className="mt-2 text-3xl font-bold text-[#020617]">{order.orderId}</h1>
      <p className="mt-4 text-slate-600">
        {order.emailSent
          ? `A copy of this QR and item list was also sent to ${order.email}.`
          : `Scan the QR below to pay. We could not send email yet — save this page and include ${order.orderId} in payment remarks.`}
      </p>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="Payment QR" width={220} height={220} className="mx-auto" />
        <p className="mt-3 text-sm font-medium text-[#0a3d62]">Scan to pay · include {order.orderId} in remarks</p>
      </div>

      <ul className="mt-8 divide-y divide-slate-100 rounded-2xl border border-slate-200">
        {items.map((item, i) => (
          <li key={`${item.sku}-${i}`} className="flex justify-between gap-3 px-4 py-3 text-sm">
            <span>
              {item.qty} × {item.name}
              <span className="ml-2 text-[11px] uppercase tracking-wide text-[#0a3d62]">{item.sku}</span>
            </span>
            <span className="font-semibold text-[#C1121F]">{formatNpr((item.priceNpr || 0) * (item.qty || 0))}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-right text-lg font-bold text-[#020617]">
        Total <span className="text-[#C1121F]">{formatNpr(order.totalNpr)}</span>
      </p>
      <p className="mt-6 text-sm text-slate-500">
        Pickup is at Kupondole, Lalitpur unless you asked for delivery. Reply to info@nepatronix.org with a payment screenshot.
      </p>
      <Link href="/shop" className="mt-8 inline-block text-sm font-medium text-[#C1121F]">
        Continue shopping
      </Link>
    </div>
  );
}
