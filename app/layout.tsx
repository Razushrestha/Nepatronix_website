import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { getOrgReviewSchema } from "@/lib/seo/org-reviews";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://nepatronix.org'),
  applicationName: "Nepatronix",
  referrer: "origin-when-cross-origin",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  title: {
    default: "Nepatronix | IoT, Robotics & STEM Education in Nepal",
    template: "%s | Nepatronix"
  },
  description:
    "Nepatronix provides hands-on IoT, Robotics, Arduino & PCB training in Nepal with real-world projects and expert mentors. 25,000+ students trained across 50+ schools.",
  keywords: [
    "IoT training in Nepal", "Robotics training in Nepal", "Arduino training Nepal",
    "STEM education Nepal", "PCB design training Nepal", "STEM lab setup Nepal",
    "robotics workshop Kathmandu", "IoT certification Nepal", "Nepatronix",
    "engineering training Nepal", "electronics course Nepal"
  ],
  authors: [{ name: "Nepatronix Engineering Solutions", url: "https://nepatronix.org" }],
  creator: "Nepatronix Engineering Solutions",
  publisher: "Nepatronix Engineering Solutions",
  category: "Education",
  manifest: '/manifest.webmanifest',
  themeColor: '#C1121F',
  appleWebApp: {
    capable: true,
    title: 'Nepatronix',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', type: 'image/png', sizes: '192x192' },
      { url: '/icons/icon-512.png', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: '/icons/icon-192.png',
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: "Nepatronix | IoT & Robotics Training in Nepal",
    description: "Hands-on engineering training and STEM education in Kathmandu. 25,000+ students trained across 50+ schools in Nepal.",
    url: 'https://nepatronix.org',
    siteName: 'Nepatronix',
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: 'https://nepatronix.org/og-banner.png',
        width: 1200,
        height: 630,
        alt: 'Nepatronix – IoT, Robotics & STEM Education in Nepal',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@nepatronix',
    creator: '@nepatronix',
    title: 'Nepatronix | IoT & Robotics Training in Nepal',
    description: 'Hands-on engineering training and STEM education in Kathmandu. 25,000+ students trained.',
    images: ['https://nepatronix.org/og-banner.png'],
  },
  alternates: {
    canonical: 'https://nepatronix.org',
    languages: {
      'en-US': 'https://nepatronix.org',
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: {
      'msvalidate.01': process.env.BING_SITE_VERIFICATION || '',
      'yandex-verification': process.env.YANDEX_SITE_VERIFICATION || '',
    },
  },
};

function buildOrgJsonLd(reviewSchema: Awaited<ReturnType<typeof getOrgReviewSchema>>) {
  const org: Record<string, unknown> = {
    "@type": ["EducationalOrganization", "LocalBusiness"],
    "@id": "https://nepatronix.org/#organization",
    "name": "Nepatronix Engineering Solutions",
    "legalName": "Nepatronix Engineering Solution Pvt. Ltd.",
    "url": "https://nepatronix.org",
    "logo": {
      "@type": "ImageObject",
      "url": "https://nepatronix.org/logo.png",
      "width": 200,
      "height": 60,
    },
    "image": "https://nepatronix.org/og-banner.png",
    "description":
      "Nepal's leading IoT, Robotics and STEM EdTech company. We train students and teachers with hands-on engineering education.",
    "telephone": "+977-9803661701",
    "email": "info@nepatronix.org",
    "foundingDate": "2021",
    "numberOfEmployees": { "@type": "QuantitativeValue", "value": 20 },
    "priceRange": "NPR 5,000 - 50,000",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Kupondole",
      "addressLocality": "Lalitpur",
      "addressRegion": "Bagmati",
      "postalCode": "44700",
      "addressCountry": "NP",
    },
    "geo": {
      "@type": "GeoCoordinates",
      "latitude": 27.6858125,
      "longitude": 85.3165781,
    },
    "openingHoursSpecification": {
      "@type": "OpeningHoursSpecification",
      "dayOfWeek": ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      "opens": "09:00",
      "closes": "18:00",
    },
    "sameAs": [
      "https://www.facebook.com/NepaTronixx",
      "https://linkedin.com/company/nepatronix",
    ],
    "contactPoint": [
      {
        "@type": "ContactPoint",
        "telephone": "+977-9803661701",
        "contactType": "customer service",
        "areaServed": "NP",
        "availableLanguage": ["English", "Nepali"],
      },
    ],
    "hasOfferCatalog": {
      "@type": "OfferCatalog",
      "name": "STEM & IoT Training Programs",
      "itemListElement": [
        { "@type": "Offer", "itemOffered": { "@type": "Course", "name": "Certified STEM Education" } },
        { "@type": "Offer", "itemOffered": { "@type": "Course", "name": "IoT & Robotics Training" } },
        { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "STEM Lab Setup" } },
      ],
    },
  };

  if (reviewSchema.aggregateRating) {
    org.aggregateRating = reviewSchema.aggregateRating;
  }
  if (reviewSchema.reviews.length) {
    org.review = reviewSchema.reviews;
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      org,
      {
        "@type": "WebSite",
        "@id": "https://nepatronix.org/#website",
        "url": "https://nepatronix.org",
        "name": "Nepatronix",
        "description": "Nepal's leading IoT, Robotics and STEM education platform",
        "inLanguage": "en",
        "publisher": { "@id": "https://nepatronix.org/#organization" },
        "potentialAction": {
          "@type": "SearchAction",
          "target": {
            "@type": "EntryPoint",
            "urlTemplate": "https://nepatronix.org/blog?q={search_term_string}",
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const reviewSchema = await getOrgReviewSchema();
  const jsonLd = buildOrgJsonLd(reviewSchema);

  return (
    <html lang="en">
      <head>
        <Script
          async
          src="https://www.googletagmanager.com/gtag/js?id=G-1PE8XYWE1"
        />
        <Script id="google-analytics">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-1PE8XYWE1');
          `}
        </Script>
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Script 
          src="https://static.cloudflareinsights.com/beacon.min.js" 
          data-cf-beacon='{"token": "f32d76b83e0f4fc09b0c3134d9b750e5"}' 
        />
        {children}
      </body>
    </html>
  );
}
