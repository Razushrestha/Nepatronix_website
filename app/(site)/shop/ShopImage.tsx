"use client";

export function ShopImage({
  src,
  alt,
  fill,
  priority,
  className = "object-contain p-4",
}: {
  src: string;
  alt: string;
  fill?: boolean;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={fill ? `absolute inset-0 h-full w-full ${className}` : className}
      onError={(e) => {
        const el = e.currentTarget
        if (el.dataset.fallback === "1") return
        el.dataset.fallback = "1"
        el.src = "/shop-placeholder.svg"
      }}
    />
  );
}
