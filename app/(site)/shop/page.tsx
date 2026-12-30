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
import { absoluteShopImage } from "@/lib/shop/component-catalog";
import { getSeoShopCatalog } from "@/lib/shop/seo-catalog";
import { AddToCartButton } from "./AddToCartButton";
import { ShopToolbar } from "./ShopToolbar";

export async function generateMetadata(): Promise<Metadata> {
  const { products, categories } = await getSeoShopCatalog();
  const names = products.map((p) => p.name);
  const categoryText = categories.map((c) => c.label).join(", ");
  const keywordPool = [...names.slice(0, 40), ...products.flatMap((p) => p.keywords)];
  const keywords = Array.from(new Set(keywordPool)).filter(Boolean).slice(0, 80);
  return {
    title: "Buy Arduino, ESP32 & STEM electronics in Nepal",
    description: `Shop ${products.length.toLocaleString("en-IN")} STEM products online from Nepatronix in Kupondole, Lalitpur — ${categoryText}. Online orders only. 2-day delivery across Nepal. ${names.join(", ").slice(0, 140)}.`,
    keywords: [
      ...keywords,
      "buy Arduino Nepal",
      "ESP32 shop Kathmandu",
      "STEM electronics Lalitpur",
      "robotics components Kupondole",
      "electronics shop Nepal",
    ],
    alternates: { canonical: `${SITE_URL}/shop` },
    openGraph: {
      title: "Nepatronix Shop | Arduino, ESP32, sensors & kits in Nepal",
      description: `Online orders only, 2-day delivery from Kupondole, Lalitpur. ${products.length.toLocaleString("en-IN")} products: ${names.join(", ").slice(0, 150)}…`,
      url: `${SITE_URL}/shop`,
      images: [{ url: `${SITE_URL}/og-banner.png`, width: 1200, height: 630, alt: "Nepatronix STEM electronics shop Nepal" }],
    },
    robots: indexingRobots,
    other: geoMetaTags,
  };
}

export const dynamic = "force-dynamic";

const PAGE_SIZE = 48;

function buildShopPageHref(params: { category?: string; q?: string; page?: number }) {
  const sp = new URLSearchParams();
  if (params.category) sp.set("category", params.category);
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/shop?${qs}` : "/shop";
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string; page?: string }>;
}) {
  const { category, q, page } = await searchParams;
  const allMatching = await listPublishedProducts(category, q);
  const totalCount = allMatching.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const currentPage = Math.min(totalPages, Math.max(1, Number(page) || 1));
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const products = allMatching.slice(startIdx, startIdx + PAGE_SIZE);

  const crumb = breadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Shop", url: `${SITE_URL}/shop` },
  ]);
  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Nepatronix STEM electronics components",
    description: "Arduino, ESP32, sensors, motors, and lab tools sold online in Nepal with 2-day delivery.",
    numberOfItems: totalCount,
    itemListElement: products.map((p, i) => {
      const url = `${SITE_URL}/shop/${p.slug}`;
      const image = absoluteShopImage(p.frontImageUrl || p.imageUrl || p.catalogImage);
      const availability = p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
      return {
        "@type": "ListItem",
        position: startIdx + i + 1,
        url,
        name: p.name,
        image,
        description: p.shortDescription,
        item: {
          "@type": "Product",
          name: p.name,
          sku: p.sku,
          url,
          image,
          description: p.shortDescription || p.description,
          category: categoryLabel(String(p.category)),
          offers: {
            "@type": "Offer",
            priceCurrency: "NPR",
            price: String(p.priceNpr),
            availability,
            url,
          },
        },
      };
    }),
  };

  // Compute visible pagination window
  const pageNumbers: (number | "ellipsis")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    if (currentPage > 3) pageNumbers.push("ellipsis");
    for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
      pageNumbers.push(i);
    }
    if (currentPage < totalPages - 2) pageNumbers.push("ellipsis");
    pageNumbers.push(totalPages);
  }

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
              Boards, sensors, robotics parts, tools, and lab kits for students, teachers, engineers, and schools across Nepal.
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-base font-medium text-white">
              You can order online only. Delivery time: 2 days.
            </p>
          </div>
        </div>

        <ShopToolbar category={category} q={q} />

        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          {totalCount > 0 ? (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
              <p>
                Showing <span className="font-semibold text-[#020617]">{startIdx + 1}</span>–
                <span className="font-semibold text-[#020617]">{Math.min(startIdx + products.length, totalCount)}</span> of{" "}
                <span className="font-semibold text-[#020617]">{totalCount.toLocaleString("en-IN")}</span> products
                {category ? (
                  <>
                    {" "}
                    in <span className="font-semibold text-[#C1121F]">{categoryLabel(category)}</span>
                  </>
                ) : null}
                {q ? (
                  <>
                    {" "}
                    matching “<span className="font-semibold text-[#020617]">{q}</span>”
                  </>
                ) : null}
              </p>
              {totalPages > 1 ? (
                <p className="text-xs font-medium text-slate-500">
                  Page {currentPage} of {totalPages}
                </p>
              ) : null}
            </div>
          ) : null}

          {products.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-slate-50 px-6 py-16 text-center text-slate-500">
              {q
                ? `No products match “${q}”. Try another name or SKU.`
                : "No published products in this category yet. Check back shortly, or contact info@nepatronix.org."}
            </p>
          ) : (
            <>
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
                      <div className="mt-2 flex flex-wrap items-baseline gap-2">
                        <p className="text-lg font-bold text-[#C1121F]">{formatNpr(p.priceNpr)}</p>
                        {p.compareAtPriceNpr && p.compareAtPriceNpr > p.priceNpr ? (
                          <p className="text-xs font-medium text-slate-400 line-through">{formatNpr(p.compareAtPriceNpr)}</p>
                        ) : null}
                      </div>
                      <p className={`text-[11px] font-medium ${p.stock > 0 ? "text-emerald-700" : "text-slate-400"}`}>
                        {p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}
                      </p>
                      <AddToCartButton sku={p.sku} name={p.name} slug={p.slug} priceNpr={p.priceNpr} stock={p.stock} imageUrl={p.imageUrl} />
                    </div>
                  </article>
                ))}
              </div>

              {totalPages > 1 ? (
                <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5" aria-label="Shop pagination">
                  {currentPage > 1 ? (
                    <Link
                      href={buildShopPageHref({ category, q, page: currentPage - 1 })}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-[#020617] hover:border-[#C1121F]/40 hover:text-[#C1121F]"
                    >
                      Previous
                    </Link>
                  ) : (
                    <span className="cursor-not-allowed rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-400">
                      Previous
                    </span>
                  )}

                  {pageNumbers.map((n, idx) =>
                    n === "ellipsis" ? (
                      <span key={`ellipsis-${idx}`} className="px-2 py-2 text-sm text-slate-400">
                        …
                      </span>
                    ) : (
                      <Link
                        key={n}
                        href={buildShopPageHref({ category, q, page: n })}
                        aria-current={n === currentPage ? "page" : undefined}
                        className={`min-w-[38px] rounded-xl border px-3 py-2 text-center text-sm font-semibold transition ${
                          n === currentPage
                            ? "border-[#C1121F] bg-[#C1121F] text-white"
                            : "border-slate-200 bg-white text-[#020617] hover:border-[#C1121F]/40 hover:text-[#C1121F]"
                        }`}
                      >
                        {n}
                      </Link>
                    )
                  )}

                  {currentPage < totalPages ? (
                    <Link
                      href={buildShopPageHref({ category, q, page: currentPage + 1 })}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-[#020617] hover:border-[#C1121F]/40 hover:text-[#C1121F]"
                    >
                      Next
                    </Link>
                  ) : (
                    <span className="cursor-not-allowed rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-400">
                      Next
                    </span>
                  )}
                </nav>
              ) : null}
            </>
          )}
        </div>

        <FaqSection
          eyebrow="Shop FAQ"
          title="Ordering STEM components"
          description="How online checkout, QR payment, and 2-day doorstep delivery work."
          items={SHOP_FAQS}
          className="bg-slate-50"
        />
      </div>
    </>
  );
}
