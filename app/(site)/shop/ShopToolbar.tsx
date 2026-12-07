"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { SHOP_CATEGORIES } from "@/lib/shop/constants";

export function ShopToolbar({ category, q }: { category?: string; q?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(q || "");

  function hrefFor(nextCategory?: string) {
    const params = new URLSearchParams();
    if (nextCategory) params.set("category", nextCategory);
    if (value.trim()) params.set("q", value.trim());
    const s = params.toString();
    return s ? `/shop?${s}` : "/shop";
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    router.push(hrefFor(category));
  }

  const chip = (active: boolean) =>
    `inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-medium ${
      active
        ? "border-[#C1121F] bg-[#C1121F] text-white"
        : "border-slate-200 bg-white text-[#020617] hover:border-[#C1121F]/40"
    }`;

  return (
    <div className="relative z-10 border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
          <form onSubmit={onSearch} className="relative w-full lg:w-72 lg:shrink-0">
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="search"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Search by name or SKU…"
              className="w-full rounded-full border border-slate-200 bg-white py-2.5 pl-10 pr-24 text-sm text-[#020617] outline-none ring-[#C1121F]/20 focus:border-[#C1121F] focus:ring-2"
              aria-label="Search shop"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#C1121F] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#A30F19]"
            >
              Search
            </button>
          </form>
          <nav className="flex min-w-0 flex-1 flex-wrap items-center gap-2 lg:flex-nowrap lg:overflow-x-auto lg:[-ms-overflow-style:none] lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden" aria-label="Shop categories">
            <Link href={hrefFor(undefined)} className={chip(!category)}>
              All
            </Link>
            {SHOP_CATEGORIES.map((c) => (
              <Link key={c.value} href={hrefFor(c.value)} className={chip(category === c.value)}>
                {c.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
