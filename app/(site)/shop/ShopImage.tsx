export function ShopImage({
  src,
  alt,
  fill,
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
    // Shop photos must bypass next/image — its optimizer caches /shop/*.jpg by URL,
    // so admin replacements never appeared when the path stayed the same.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={fill ? `absolute inset-0 h-full w-full ${className}` : className}
    />
  );
}
