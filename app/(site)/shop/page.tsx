import type { Metadata } from "next";
import Link from "next/link";
import { ShopCardMedia } from "./ShopCardMedia";
import { indexingRobots } from "@/lib/seo/indexingRobots";
import { geoMetaTags } from "@/lib/seo/geo";
import { breadcrumbJsonLd, faqJsonLd, SITE_URL } from "@/lib/seo/jsonLd";
import { FaqSection } from "../components/FaqSection";
import { SHOP_FAQS } from "../data/faqs";
import { formatNpr } from "@/lib/shop/constants";
import { categoryLabel, listPublishedProducts } from "@/lib/shop/queries";
import { absoluteShopImage, COMPONENT_NAME_LIST } from "@/lib/shop/component-catalog";
import { AddToCartButton } from "./AddToCartButton";
import { ShopToolbar } from "./ShopToolbar";

export const metadata: Metadata = {
  title: "Buy Arduino, ESP32 & STEM electronics in Nepal",
  description: `Order Arduino, ESP32, sensors and STEM kits online from Nepatronix in Kupondole, Lalitpur. Online only. 2-day delivery across Nepal. ${COMPONENT_NAME_LIST.slice(0, 140)}.`,
  keywords: [
    ...COMPONENT_NAME_LIST.split(", "),
    "buy Arduino Nepal",
    "ESP32 shop Kathmandu",
    "STEM electronics Lalitpur",
    "robotics components Kupondole",
    "electronics shop Nepal",
  ],
  alternates: { canonical: `${SITE_URL}/shop` },
  openGraph: {
    title: "Nepatronix Shop | Arduino, ESP32, sensors & kits in Nepal",
    description: `Online orders only, 2-day delivery from Kupondole, Lalitpur. Catalog: ${COMPONENT_NAME_LIST.slice(0, 180)}…`,
    url: `${SITE_URL}/shop`,
    images: [{ url: `${SITE_URL}/og-banner.png`, width: 1200, height: 630, alt: "Nepatronix STEM electronics shop Nepal" }],
  },
  robots: indexingRobots,
  other: geoMetaTags,
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const { category, q } = await searchParams;
  const products = await listPublishedProducts(category, q);
  const crumb = breadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Shop", url: `${SITE_URL}/shop` },
  ]);
  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Nepatronix STEM electronics components",
    description: "Arduino, ESP32, sensors, motors, and lab tools sold online in Nepal with 2-day delivery.",
    numberOfItems: products.length,
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE_URL}/shop/${p.slug}`,
      name: p.name,
      image: absoluteShopImage(p.catalogImage || p.imageUrl),
      description: p.shortDescription,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumb) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(SHOP_FAQS)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }} />
      <div className="min-h-screen bg-white">
        <div className="relative overflow-hidden bg-[#020617] pt-32 pb-20">
          <div className="absolute inset-0">
            <div className="absolute top-0 right-0 h-[400px] w-[400px] translate-x-1/2 -translate-y-1/2 rounded-full bg-[#C1121F]/10 blur-[100px]" />
            <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "radial-gradient(white 0.5px, transparent 0.5px)", backgroundSize: "30px 30px" }} />
          </div>
          <div className="relative z-10 mx-auto max-w-4xl px-6 text-center">
            <div className="mb-6 flex items-center justify-center gap-3">
              <span className="h-[2px] w-10 bg-[#C1121F]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#C1121F]">Shop</span>
              <span className="h-[2px] w-10 bg-[#C1121F]" />
            </div>
            <h1 className="mb-6 text-3xl font-bold text-white md:text-5xl">
              STEM components <span className="text-[#C1121F]">&amp; kits</span>
            </h1>
            <p className="mx-auto max-w-2xl text-lg leading-relaxed text-slate-400">
              Boards, sensors, and lab kits for students, teachers, and schools. Checkout emails a payment QR to your inbox.
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-base font-medium text-white">
              You can order online only. Delivery time: 2 days.
            </p>
          </div>
        </div>

        <ShopToolbar category={category} q={q} />

        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          {products.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-slate-50 px-6 py-16 text-center text-slate-500">
              {q
                ? `No products match “${q}”. Try another name or SKU.`
                : "No published products in this category yet. Check back shortly, or contact info@nepatronix.org."}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {products.map((p) => (
                <article key={p.sku} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-[#C1121F]/20 hover:shadow-md">
                  <ShopCardMedia href={`/shop/${p.slug}`} name={p.name} frontUrl={p.frontImageUrl} backUrl={p.backImageUrl} imageAlt={p.imageAlt} />
                  <div className="flex flex-1 flex-col p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0a3d62]">{p.sku}</p>
                    <Link href={`/shop/${p.slug}`} className="mt-1 font-semibold text-[#020617] hover:text-[#C1121F]">
                      {p.name}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">{categoryLabel(String(p.category))}</p>
                    {p.shortDescription ? (
                      <p className="mt-1 line-clamp-3 text-xs leading-5 text-slate-600">{p.shortDescription}</p>
                    ) : null}
                    <p className="mt-2 text-lg font-bold text-[#C1121F]">{formatNpr(p.priceNpr)}</p>
                    <p className={`text-[11px] font-medium ${p.stock > 0 ? "text-emerald-700" : "text-slate-400"}`}>
                      {p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}
                    </p>
                    <AddToCartButton sku={p.sku} name={p.name} slug={p.slug} priceNpr={p.priceNpr} stock={p.stock} imageUrl={p.imageUrl} />
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <FaqSection
          eyebrow="Shop FAQ"
          title="Ordering STEM components"
          description="How checkout, QR payment, and pickup at Kupondole work."
          items={SHOP_FAQS}
          className="bg-slate-50"
        />
      </div>
    </>
  );
}
