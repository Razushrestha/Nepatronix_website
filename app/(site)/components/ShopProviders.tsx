"use client";

import { ShopCartProvider } from "@/lib/shop/cart";

export function ShopProviders({ children }: { children: React.ReactNode }) {
  return <ShopCartProvider>{children}</ShopCartProvider>;
}
