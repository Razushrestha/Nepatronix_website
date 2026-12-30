import type { Metadata } from "next";
import { ProductGallery } from "../ProductGallery";
import Link from "next/link";
import { notFound } from "next/navigation";
import { indexingRobots } from "@/lib/seo/indexingRobots";
import { geoMetaTags } from "@/lib/seo/geo";
import { breadcrumbJsonLd, faqJsonLd, SITE_URL } from "@/lib/seo/jsonLd";
import { categoryLabel, getPublishedProduct } from "@/lib/shop/queries";
import { absoluteShopImage } from "@/lib/shop/component-catalog";
import { formatNpr } from "@/lib/shop/constants";
import { AddToCartButton } from "../AddToCartButton";

export const revalidate = 120;

function absoluteProductImages(product: { imageUrl: string; catalogImage: string; images: { url: string }[] }): string[] {
  const raw = [product.imageUrl, product.catalogImage, ...product.images.map((img) => img.url)];
  const out: string[] = [];
  for (const value of raw) {
    const url = String(value || "").trim();
    if (!url || url.startsWith("data:")) continue;
    const abs = absoluteShopImage(url);
    if (!out.includes(abs)) out.push(abs);
  }
  return out.length ? out : [`${SITE_URL}/shop-placeholder.svg`];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublishedProduct(slug);
  if (!product) return { title: "Product not found" };
  const images = absoluteProductImages(product);
  const ogImage = images[0];
  const description =
    product.seoDescription ||
    product.shortDescription ||
    `Buy ${product.name} online in Nepal from Nepatronix, Kupondole Lalitpur. 2-day delivery.`;
  return {
    title: product.seoTitle || `${product.name} in Nepal | Nepatronix Shop`,
    description,
    keywords: product.keywords,
    alternates: { canonical: `${SITE_URL}/shop/${product.slug}` },
    robots: indexingRobots,
    other: {
      ...geoMetaTags,
      "product:price:amount": String(product.priceNpr),
      "product:price:currency": "NPR",
      "product:availability": product.stock > 0 ? "in stock" : "out of stock",
    },
    openGraph: {
      title: product.seoTitle || product.name,
      description,
      url: `${SITE_URL}/shop/${product.slug}`,
      images: images.slice(0, 4).map((url) => ({ url, alt: product.imageAlt })),
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description,
      images: [ogImage],
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getPublishedProduct(slug);
  if (!product) notFound();

  const crumb = breadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Shop", url: `${SITE_URL}/shop` },
    { name: product.name, url: `${SITE_URL}/shop/${product.slug}` },
  ]);
  const productImages = absoluteProductImages(product);
  const productUrl = `${SITE_URL}/shop/${product.slug}`;
  const additionalProperties = product.specifications
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((line) => {
      const [k, ...rest] = line.split(":");
      return {
        "@type": "PropertyValue",
        name: k.trim(),
        value: rest.join(":").trim() || "—",
      };
    });
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    mpn: product.sku,
    url: productUrl,
    description: product.description || product.shortDescription,
    image: productImages,
    brand: { "@type": "Brand", name: "Nepatronix" },
    category: categoryLabel(String(product.category)),
    keywords: product.keywords.join(", "),
    seller: { "@id": `${SITE_URL}/#organization` },
    areaServed: { "@type": "Country", name: "Nepal" },
    ...(additionalProperties.length ? { additionalProperty: additionalProperties } : {}),
    offers: {
      "@type": "Offer",
      priceCurrency: "NPR",
      price: String(product.priceNpr),
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: productUrl,
      seller: { "@id": `${SITE_URL}/#organization` },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
          transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 2, unitCode: "DAY" },
        },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "NP" },
      },
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumb) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }} />
      {product.faqs.length ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(product.faqs)) }} />
      ) : null}
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <p className="text-sm text-slate-500">
          <Link href="/shop" className="hover:text-[#C1121F]">Shop</Link>
          <span className="mx-2">/</span>
          {categoryLabel(String(product.category))}
        </p>
        <div className="mt-6 grid gap-10 md:grid-cols-2">
          <ProductGallery name={product.name} frontUrl={product.frontImageUrl} backUrl={product.backImageUrl} images={product.images} />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0a3d62]">{product.sku}</p>
            <h1 className="mt-2 text-3xl font-bold text-[#020617]">{product.name}</h1>
            <p className="mt-4 text-3xl font-bold text-[#C1121F]">{formatNpr(product.priceNpr)}</p>
            {product.compareAtPriceNpr ? (
              <p className="text-sm text-slate-400 line-through">{formatNpr(product.compareAtPriceNpr)}</p>
            ) : null}
            {product.shortDescription &&
            (!product.description ||
              !product.description
                .toLowerCase()
                .startsWith(product.shortDescription.replace(/\.{3}$/, "").trim().slice(0, 48).toLowerCase())) ? (
              <p className="mt-4 leading-relaxed text-slate-600">{product.shortDescription}</p>
            ) : null}
            {product.description ? (
              <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{product.description.replace(/<[^>]+>/g, " ")}</div>
            ) : null}
            {product.specifications ? (
              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0a3d62]">Specifications</h2>
                <dl className="mt-3 space-y-1.5 text-sm">
                  {product.specifications.split("\n").filter(Boolean).map((line) => {
                    const [k, ...rest] = line.split(":")
                    const v = rest.join(":").trim()
                    return (
                      <div key={line} className="flex justify-between gap-4 border-b border-slate-200/80 py-1.5 last:border-0">
                        <dt className="text-slate-500">{k.trim()}</dt>
                        <dd className="font-medium text-[#020617]">{v || "—"}</dd>
                      </div>
                    )
                  })}
                </dl>
              </div>
            ) : null}
            <p className={`mt-4 text-sm font-medium ${product.stock > 0 ? "text-emerald-700" : "text-slate-400"}`}>
              {product.stock > 0 ? `${product.stock} ${product.unit} in stock` : "Out of stock"}
            </p>
            <p className="mt-2 text-sm text-slate-500">You can order online only. Delivery time: 2 days.</p>
            {product.datasheetUrl ? (
              <a href={product.datasheetUrl} className="mt-3 inline-block text-sm font-medium text-[#0a3d62] underline" target="_blank" rel="noreferrer">
                Datasheet
              </a>
            ) : null}
            <AddToCartButton
              sku={product.sku}
              name={product.name}
              slug={product.slug}
              priceNpr={product.priceNpr}
              stock={product.stock}
              imageUrl={product.imageUrl}
              variant="pdp"
            />
            <Link href="/shop/cart" className="mt-3 block text-center text-sm font-medium text-[#020617] hover:text-[#C1121F]">
              View cart
            </Link>
            {product.faqs.length ? (
              <div className="mt-8 border-t border-slate-200 pt-6">
                <h2 className="text-sm font-semibold text-[#020617]">Questions</h2>
                <dl className="mt-3 space-y-3">
                  {product.faqs.map((faq) => (
                    <div key={faq.question}>
                      <dt className="text-sm font-medium text-slate-800">{faq.question}</dt>
                      <dd className="mt-1 text-sm leading-relaxed text-slate-600">{faq.answer}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
