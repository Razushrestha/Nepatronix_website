"use client";

import { useState } from "react";
import { ShopImage } from "./ShopImage";

export function ProductGallery({
  name,
  frontUrl,
  backUrl,
  images,
}: {
  name: string;
  frontUrl: string;
  backUrl?: string;
  images?: { url: string; alt?: string }[];
}) {
  const gallery =
    images && images.length > 0
      ? images
      : [
          { url: frontUrl, alt: `${name} front` },
          ...(backUrl ? [{ url: backUrl, alt: `${name} back` }] : []),
        ];

  const [activeIdx, setActiveIdx] = useState(0);
  const safeIdx = activeIdx < gallery.length ? activeIdx : 0;
  const current = gallery[safeIdx] || { url: frontUrl, alt: name };

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <ShopImage
          key={current.url}
          src={current.url}
          alt={current.alt || name}
          fill
          sizes="50vw"
          priority
          className="object-contain p-8"
        />
      </div>
      {gallery.length > 1 ? (
        <div
          className={`mt-3 grid gap-2 ${
            gallery.length === 2 ? "grid-cols-2" : gallery.length === 3 ? "grid-cols-3" : "grid-cols-4"
          }`}
          role="tablist"
          aria-label="Product views"
        >
          {gallery.map((img, idx) => {
            const active = idx === safeIdx;
            const label = gallery.length === 2 ? (idx === 0 ? "Front" : "Back") : `View ${idx + 1}`;
            return (
              <button
                key={img.url}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveIdx(idx)}
                className={`overflow-hidden rounded-xl border bg-white text-left transition ${
                  active ? "border-[#C1121F] ring-1 ring-[#C1121F]" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <span className="relative block aspect-square">
                  <ShopImage src={img.url} alt={img.alt || `${name} ${label}`} fill sizes="15vw" className="object-contain p-2" />
                </span>
                <span className="block px-2 py-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
