"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type CartLine = {
  sku: string;
  name: string;
  slug: string;
  priceNpr: number;
  qty: number;
  imageUrl?: string;
  stock: number;
};

type CartContextValue = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  add: (item: Omit<CartLine, "qty">, qty?: number) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "nepatronix-shop-cart";
const CartContext = createContext<CartContextValue | null>(null);

function clampQty(qty: number, stock: number) {
  const n = Math.floor(Number(qty) || 0);
  const max = Math.max(0, stock);
  return Math.min(max, Math.max(0, n));
}

export function ShopCartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartLine[];
        if (Array.isArray(parsed)) setLines(parsed.filter((l) => l?.sku && l.qty > 0));
      }
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines, ready]);

  const add = useCallback((item: Omit<CartLine, "qty">, qty = 1) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.sku === item.sku);
      if (existing) {
        return prev.map((l) =>
          l.sku === item.sku
            ? { ...l, ...item, qty: clampQty(l.qty + qty, item.stock) }
            : l
        );
      }
      const nextQty = clampQty(qty, item.stock);
      if (nextQty <= 0) return prev;
      return [...prev, { ...item, qty: nextQty }];
    });
  }, []);

  const setQty = useCallback((sku: string, qty: number) => {
    setLines((prev) =>
      prev
        .map((l) => (l.sku === sku ? { ...l, qty: clampQty(qty, l.stock) } : l))
        .filter((l) => l.qty > 0)
    );
  }, []);

  const remove = useCallback((sku: string) => {
    setLines((prev) => prev.filter((l) => l.sku !== sku));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((s, l) => s + l.qty, 0);
    const subtotal = lines.reduce((s, l) => s + l.qty * l.priceNpr, 0);
    return { lines, count, subtotal, add, setQty, remove, clear };
  }, [lines, add, setQty, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

const EMPTY_CART: CartContextValue = {
  lines: [],
  count: 0,
  subtotal: 0,
  add: () => undefined,
  setQty: () => undefined,
  remove: () => undefined,
  clear: () => undefined,
};

export function useShopCart() {
  return useContext(CartContext) ?? EMPTY_CART;
}
