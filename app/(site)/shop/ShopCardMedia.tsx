"use client";

import Link from "next/link";
import { ShopImage } from "./ShopImage";

export function ShopCardMedia({
  href,
  name,
  frontUrl,
  backUrl,
  imageAlt,
}: {
  href: string;
  name: string;
  frontUrl: string;
  backUrl?: string;
  imageAlt?: string;
}) {
  const hasBack = Boolean(backUrl);
  return (
    <Link href={href} className="group relative aspect-square bg-white">
      <ShopImage
        src={frontUrl}
        alt={imageAlt || `${name} front`}
        fill
        sizes="(max-width: 768px) 50vw, 25vw"
        className={`object-contain p-4 transition-opacity duration-200 ${hasBack ? "group-hover:opacity-0" : ""}`}
      />
      {hasBack ? (
        <ShopImage
          src={backUrl!}
          alt={`${name} back`}
          fill
          sizes="(max-width: 768px) 50vw, 25vw"
          className="object-contain p-4 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        />
      ) : null}
      {hasBack ? (
        <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-[#020617]/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
          Front / Back
        </span>
      ) : null}
    </Link>
  );
}
