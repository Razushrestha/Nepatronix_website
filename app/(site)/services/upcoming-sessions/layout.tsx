import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/page-meta";

export const revalidate = 900;

export const metadata: Metadata = pageMetadata({
  title: "Upcoming STEM & IoT Sessions in Nepal",
  description:
    "See upcoming Nepatronix workshops and certified IoT, robotics and STEM sessions in Kathmandu Valley and across Nepal. Enroll from Kupondole, Lalitpur.",
  path: "/services/upcoming-sessions",
  keywords: [
    "STEM workshop Nepal",
    "upcoming IoT training Kathmandu",
    "robotics workshop Lalitpur",
    "Nepatronix sessions",
  ],
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
