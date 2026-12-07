import Image from "next/image";

export function ShopImage({
  src,
  alt,
  fill,
  sizes,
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
  const useImg = src.startsWith("http") || src.endsWith(".svg");
  if (useImg) {
    return (
      // External URLs and SVGs (Next/Image blocks SVG unless dangerouslyAllowSVG).
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        className={fill ? `absolute inset-0 h-full w-full ${className}` : className}
      />
    );
  }
  return <Image src={src} alt={alt} fill={fill} sizes={sizes} priority={priority} className={className} />;
}
