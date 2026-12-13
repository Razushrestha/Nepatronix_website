import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/page-meta";

export const metadata: Metadata = pageMetadata({
  title: "Checkout",
  description: "Checkout Nepatronix STEM electronics. Pay by QR. 2-day delivery from Kupondole, Lalitpur.",
  path: "/shop/checkout",
  noIndex: true,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
