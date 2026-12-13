import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/page-meta";

export const revalidate = 1800;

export const metadata: Metadata = pageMetadata({
  title: "IoT, Robotics & Arduino Courses in Nepal",
  description:
    "Certified IoT, robotics, Arduino, ESP32 and PCB design courses from Nepatronix in Kupondole, Lalitpur. Online, onsite and school workshops across Nepal.",
  path: "/services/courses",
  keywords: [
    "IoT course Nepal",
    "robotics course Kathmandu",
    "Arduino training Lalitpur",
    "ESP32 course Nepal",
    "PCB design training Nepal",
    "STEM tutor training",
    "Nepatronix courses",
  ],
});

export default function Layout({ children }: { children: React.ReactNode }) {
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://nepatronix.org" },
      { "@type": "ListItem", position: 2, name: "Services", item: "https://nepatronix.org/services" },
      { "@type": "ListItem", position: 3, name: "Courses", item: "https://nepatronix.org/services/courses" },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {children}
    </>
  );
}
