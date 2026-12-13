import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/page-meta";

export const metadata: Metadata = pageMetadata({
  title: "Cart",
  description: "Your Nepatronix STEM electronics cart. Online orders only, 2-day delivery in Nepal.",
  path: "/shop/cart",
  noIndex: true,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
