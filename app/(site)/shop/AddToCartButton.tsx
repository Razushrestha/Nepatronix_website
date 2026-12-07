"use client";

import { useShopCart } from "@/lib/shop/cart";
import { formatNpr } from "@/lib/shop/constants";

type Props = {
  sku: string;
  name: string;
  slug: string;
  priceNpr: number;
  stock: number;
  imageUrl?: string;
  variant?: "card" | "pdp";
};

export function AddToCartButton({ sku, name, slug, priceNpr, stock, imageUrl, variant = "card" }: Props) {
  const { add, lines } = useShopCart();
  const inCart = lines.find((l) => l.sku === sku)?.qty || 0;
  const disabled = stock <= 0;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => add({ sku, name, slug, priceNpr, stock, imageUrl }, 1)}
      className={
        variant === "pdp"
          ? "mt-6 inline-flex w-full items-center justify-center rounded-md bg-[#C1121F] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#A30F19] disabled:cursor-not-allowed disabled:bg-slate-300"
          : "mt-3 w-full rounded-md bg-[#C1121F] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#A30F19] disabled:cursor-not-allowed disabled:bg-slate-300"
      }
    >
      {disabled ? "Out of stock" : inCart ? `Add another · ${formatNpr(priceNpr)}` : `Add to cart · ${formatNpr(priceNpr)}`}
    </button>
  );
}
