"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useShopCart } from "@/lib/shop/cart";
import { formatNpr } from "@/lib/shop/constants";

export default function CheckoutPage() {
  const { lines, subtotal, clear } = useShopCart();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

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
          notes: form.get("notes"),
          fulfillment: form.get("fulfillment"),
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
      <div className="mx-auto max-w-xl px-4 py-16">
        <p className="text-slate-500">
          Nothing to check out. <Link href="/shop" className="text-[#C1121F]">Go to shop</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-2">
      <form onSubmit={onSubmit} className="space-y-4">
        <h1 className="text-3xl font-bold text-[#020617]">Checkout</h1>
        <p className="text-sm text-slate-500">We will email a payment QR and this order list to the address you enter.</p>
        <label className="block text-sm font-medium text-[#020617]">
          Full name
          <input name="name" required className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2" />
        </label>
        <label className="block text-sm font-medium text-[#020617]">
          Email (QR is sent here)
          <input name="email" type="email" required className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2" />
        </label>
        <label className="block text-sm font-medium text-[#020617]">
          Phone
          <input name="phone" className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2" />
        </label>
        <label className="block text-sm font-medium text-[#020617]">
          Fulfillment
          <select name="fulfillment" className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2">
            <option value="pickup">Pickup — Kupondole, Lalitpur</option>
            <option value="delivery">Delivery (we will confirm)</option>
          </select>
        </label>
        <label className="block text-sm font-medium text-[#020617]">
          Notes
          <textarea name="notes" rows={3} className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2" />
        </label>
        {error ? <p className="text-sm text-[#C1121F]">{error}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-[#C1121F] px-5 py-3 text-sm font-semibold text-white hover:bg-[#A30F19] disabled:opacity-60"
        >
          {pending ? "Placing order…" : `Place order · ${formatNpr(subtotal)}`}
        </button>
      </form>
      <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
        <h2 className="font-semibold text-[#020617]">Order summary</h2>
        <ul className="mt-4 space-y-3 text-sm">
          {lines.map((l) => (
            <li key={l.sku} className="flex justify-between gap-3">
              <span>{l.qty} × {l.name}</span>
              <span className="font-medium text-[#C1121F]">{formatNpr(l.priceNpr * l.qty)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 flex justify-between text-base font-bold text-[#020617]">
          Total <span className="text-[#C1121F]">{formatNpr(subtotal)}</span>
        </p>
      </aside>
    </div>
  );
}
