"use client";

import Link from "next/link";
import { ShopImage } from "../ShopImage";
import { useShopCart } from "@/lib/shop/cart";
import { formatNpr } from "@/lib/shop/constants";

export default function CartPage() {
  const { lines, subtotal, setQty, remove } = useShopCart();

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold text-[#020617]">Your cart</h1>
      {lines.length === 0 ? (
        <p className="mt-8 text-slate-500">
          Cart is empty. <Link href="/shop" className="font-medium text-[#C1121F]">Browse the shop</Link>
        </p>
      ) : (
        <>
          <ul className="mt-8 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {lines.map((line) => (
              <li key={line.sku} className="flex gap-4 p-4">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white">
                  <ShopImage src={line.imageUrl || "/logo.png"} alt="" fill className="object-contain p-2" />
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/shop/${line.slug}`} className="font-semibold text-[#020617] hover:text-[#C1121F]">
                    {line.name}
                  </Link>
                  <p className="text-[11px] uppercase tracking-wider text-[#0a3d62]">{line.sku}</p>
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-xs text-slate-500">
                      Unit price: <span className="font-semibold text-[#020617]">{formatNpr(line.priceNpr)}</span>
                    </p>
                    <p className="text-sm font-bold text-[#C1121F]">
                      {line.qty} × {formatNpr(line.priceNpr)} = {formatNpr(line.priceNpr * line.qty)}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={line.stock}
                      value={line.qty}
                      onChange={(e) => setQty(line.sku, Number(e.target.value))}
                      className="w-16 rounded-md border border-slate-200 px-2 py-1 text-sm"
                    />
                    <button type="button" onClick={() => remove(line.sku)} className="text-xs text-slate-500 hover:text-[#C1121F]">
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center justify-between">
            <p className="text-lg font-bold text-[#020617]">
              Subtotal <span className="text-[#C1121F]">{formatNpr(subtotal)}</span>
            </p>
            <Link href="/shop/checkout" className="rounded-md bg-[#C1121F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#A30F19]">
              Checkout
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
