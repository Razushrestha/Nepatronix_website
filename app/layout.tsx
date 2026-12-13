import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { geoMetaTags } from "@/lib/seo/geo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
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
    "engineering training Nepal", "electronics course Nepal",
    "buy Arduino Nepal", "ESP32 shop Nepal", "STEM electronics Kupondole Lalitpur",
  ],
  other: geoMetaTags,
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
