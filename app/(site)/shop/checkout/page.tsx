"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useShopCart } from "@/lib/shop/cart";
import { formatNpr } from "@/lib/shop/constants";
import { ShopImage } from "../ShopImage";

const NEPAL_CITIES = [
  "Kathmandu",
  "Lalitpur",
  "Bhaktapur",
  "Pokhara",
  "Bharatpur (Chitwan)",
  "Biratnagar",
  "Birgunj",
  "Butwal",
  "Dharan",
  "Hetauda",
  "Itahari",
  "Janakpur",
  "Nepalgunj",
  "Dhangadhi",
  "Birtamode",
  "Damak",
  "Ghorahi",
  "Tulsipur",
  "Banepa",
  "Dhulikhel",
];

export default function CheckoutPage() {
  const { lines, subtotal, clear } = useShopCart();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const totalUnits = lines.reduce((s, l) => s + l.qty, 0);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/shop/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          secondaryPhone: form.get("secondaryPhone"),
          fulfillment: "delivery",
          city: form.get("city"),
          deliveryLocation: form.get("deliveryLocation"),
          landmark: form.get("landmark"),
          buyerPan: form.get("buyerPan"),
          notes: form.get("notes"),
          items: lines.map((l) => ({ sku: l.sku, qty: l.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");
      clear();
      router.push(`/shop/order/${data.orderId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setPending(false);
    }
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-base text-slate-600">
          Your cart is currently empty.{" "}
          <Link href="/shop" className="font-semibold text-[#C1121F] hover:underline">
            Browse STEM components →
          </Link>
        </p>
      </div>
    );
  }

  const inputCls =
    "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#020617] placeholder:text-slate-400 outline-none ring-[#C1121F]/15 transition focus:border-[#C1121F] focus:ring-2";

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C1121F]">
          Nepatronix Shop · Online Order
        </p>
        <h1 className="mt-1.5 text-3xl font-bold text-[#020617] sm:text-4xl">Checkout &amp; Delivery Details</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Provide accurate contact numbers and a nearby landmark so our rider or dispatch team can reach you smoothly.
          On the next step you&apos;ll get instant <strong>Global IME Bank</strong> &amp; <strong>eSewa</strong> payment QRs.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Detailed Checkout Form */}
        <form onSubmit={onSubmit} className="space-y-6 lg:col-span-7">
          {/* 1. Customer & Primary/Secondary Contact */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C1121F] text-xs font-bold text-white">
                1
              </span>
              <div>
                <h2 className="text-base font-bold text-[#020617]">Customer &amp; Contact Numbers</h2>
                <p className="text-xs text-slate-500">
                  Add a secondary contact so delivery is never delayed if your primary phone is busy.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Full Name <span className="text-[#C1121F]">*</span>
                <input
                  name="name"
                  required
                  placeholder="e.g. Raju Shrestha"
                  className={inputCls}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Email Address <span className="text-[#C1121F]">*</span>
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  className={inputCls}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Primary Contact Number <span className="text-[#C1121F]">*</span>
                <input
                  name="phone"
                  type="tel"
                  required
                  placeholder="98XXXXXXXX (Rider calls first)"
                  className={inputCls}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Secondary Contact Number <span className="font-normal text-slate-400">(Alternate / WhatsApp)</span>
                <input
                  name="secondaryPhone"
                  type="tel"
                  placeholder="98XXXXXXXX or landline (optional)"
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          {/* 2. Online Delivery Location + Landmark (Online Delivery Only) */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C1121F] text-xs font-bold text-white">
                  2
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#020617]">Delivery Location &amp; Nearest Landmark</h2>
                  <p className="text-xs text-slate-500">
                    Online delivery only (no physical office pickup) — 2-day doorstep delivery across Nepal.
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#C1121F]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#C1121F]">
                Online Delivery Only · 2 Days
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                City / Municipality / District <span className="text-[#C1121F]">*</span>
                <input
                  name="city"
                  list="nepal-cities-list"
                  required
                  placeholder="e.g. Kathmandu, Lalitpur, Pokhara…"
                  className={inputCls}
                />
                <datalist id="nepal-cities-list">
                  {NEPAL_CITIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Delivery Area / Tole / Street &amp; Ward <span className="text-[#C1121F]">*</span>
                <input
                  name="deliveryLocation"
                  required
                  placeholder="e.g. New Baneshwor-10, Thapa Gaun"
                  className={inputCls}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                Nearest Landmark <span className="text-[#C1121F]">*</span>
                <input
                  name="landmark"
                  required
                  placeholder="e.g. Near Civil Hospital / Opposite Bhatbhateni / Beside Everest Bank"
                  className={inputCls}
                />
                <span className="mt-1 block text-[11px] font-normal text-slate-400">
                  Mention a well-known chowk, school, hospital, temple, bank, or building nearby for fast rider navigation.
                </span>
              </label>
            </div>
          </section>

          {/* 3. Optional VAT Billing & Delivery Instructions */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-white">
                3
              </span>
              <div>
                <h2 className="text-base font-bold text-[#020617]">Billing &amp; Delivery Notes (Optional)</h2>
                <p className="text-xs text-slate-500">
                  For schools, labs, or companies requiring a VAT bill, or special rider instructions.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-semibold text-slate-700">
                Organization / Buyer PAN or VAT Number <span className="font-normal text-slate-400">(Optional)</span>
                <input
                  name="buyerPan"
                  placeholder="Enter PAN/VAT number if you need a formal tax invoice"
                  className={inputCls}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Special Instructions / Notes <span className="font-normal text-slate-400">(Optional)</span>
                <textarea
                  name="notes"
                  rows={3}
                  placeholder="Preferred delivery time, gate/house description, or extra WhatsApp note…"
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-[#C1121F]">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-xl bg-[#C1121F] px-6 py-3.5 text-base font-bold text-white shadow-md shadow-[#C1121F]/20 transition hover:bg-[#A30F19] disabled:opacity-60"
          >
            {pending ? "Placing your order…" : `Place Order & View Payment QR · ${formatNpr(subtotal)}`}
          </button>
        </form>

        {/* Right: Itemized Order Summary + Payment/Delivery Info */}
        <aside className="space-y-5 lg:col-span-5 self-start lg:sticky lg:top-28">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-bold text-[#020617]">Order Summary</h2>
              <span className="text-xs font-semibold text-slate-500">
                {lines.length} component{lines.length === 1 ? "" : "s"} · {totalUnits} pcs
              </span>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2">Component</th>
                    <th className="px-2 py-2 text-right">Price</th>
                    <th className="px-2 py-2 text-center">Qty</th>
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((l) => (
                    <tr key={l.sku}>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-white">
                            <ShopImage
                              src={l.imageUrl || "/shop-placeholder.svg"}
                              alt=""
                              fill
                              className="object-contain p-1"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="line-clamp-2 text-xs font-semibold text-[#020617]">{l.name}</p>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#0a3d62]">{l.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2.5 text-right whitespace-nowrap text-xs text-slate-600">
                        {formatNpr(l.priceNpr)}
                      </td>
                      <td className="px-2 py-2.5 text-center whitespace-nowrap text-xs font-bold text-[#020617]">
                        {l.qty}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap text-xs font-bold text-[#C1121F]">
                        {formatNpr(l.priceNpr * l.qty)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50">
                    <td colSpan={2} className="px-3 py-3 text-right text-sm font-bold text-[#020617]">
                      Total Amount
                    </td>
                    <td className="px-2 py-3 text-center text-xs font-bold text-slate-600">{totalUnits} pcs</td>
                    <td className="px-3 py-3 text-right text-base font-extrabold text-[#C1121F] whitespace-nowrap">
                      {formatNpr(subtotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <Link
              href="/shop/cart"
              className="mt-3 inline-block text-xs font-semibold text-[#0a3d62] hover:text-[#C1121F]"
            >
              ← Edit quantities in cart
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-600 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#020617]">
              How Payment &amp; Delivery Works
            </h3>
            <p>
              <strong className="text-[#020617]">1. Instant QR Payment:</strong> Pay via{" "}
              <strong className="text-[#0a3d62]">Global IME Bank QR</strong> (any mobile banking / Fonepay app) or{" "}
              <strong className="text-emerald-700">eSewa QR</strong> right after placing the order.
            </p>
            <p>
              <strong className="text-[#020617]">2. Order Verification:</strong> Include your generated{" "}
              <strong>Order ID</strong> in payment remarks and share your screenshot via WhatsApp or email.
            </p>
            <p>
              <strong className="text-[#020617]">3. Need Help?</strong> Call or WhatsApp{" "}
              <a href="tel:+9779803661701" className="font-semibold text-[#C1121F]">
                +977-9803661701
              </a>{" "}
              or email{" "}
              <a href="mailto:info@nepatronix.org" className="font-semibold text-[#0a3d62]">
                info@nepatronix.org
              </a>
              .
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
