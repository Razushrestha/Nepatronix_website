"use client";

import { useState } from "react";
import { ShopImage } from "./ShopImage";

export function ProductGallery({
  name,
  frontUrl,
  backUrl,
}: {
  name: string;
  frontUrl: string;
  backUrl?: string;
}) {
  const [side, setSide] = useState<"front" | "back">("front");
  const hasBack = Boolean(backUrl);
  const src = side === "back" && hasBack ? backUrl! : frontUrl;

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <ShopImage
          key={src}
          src={src}
          alt={`${name} ${side}`}
          fill
          sizes="50vw"
          priority
          className="object-contain p-8"
        />
      </div>
      {hasBack ? (
        <div className="mt-3 grid grid-cols-2 gap-2" role="tablist" aria-label="Product views">
          <button
            type="button"
            role="tab"
            aria-selected={side === "front"}
            onClick={() => setSide("front")}
            className={`overflow-hidden rounded-xl border bg-white text-left ${
              side === "front" ? "border-[#C1121F] ring-1 ring-[#C1121F]" : "border-slate-200"
            }`}
          >
            <span className="relative block aspect-square">
              <ShopImage src={frontUrl} alt={`${name} front`} fill sizes="20vw" className="object-contain p-2" />
            </span>
            <span className="block px-2 py-1.5 text-center text-xs font-semibold uppercase tracking-wider text-slate-600">
              Front
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={side === "back"}
            onClick={() => setSide("back")}
            className={`overflow-hidden rounded-xl border bg-white text-left ${
              side === "back" ? "border-[#C1121F] ring-1 ring-[#C1121F]" : "border-slate-200"
            }`}
          >
            <span className="relative block aspect-square">
              <ShopImage src={backUrl!} alt={`${name} back`} fill sizes="20vw" className="object-contain p-2" />
            </span>
            <span className="block px-2 py-1.5 text-center text-xs font-semibold uppercase tracking-wider text-slate-600">
              Back
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
