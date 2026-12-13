import type { Metadata } from 'next'
import { indexingRobots } from './indexingRobots'
import { SITE_URL } from './jsonLd'
import { geoMetaTags } from './geo'

const OG = `${SITE_URL}/og-banner.png`

export function pageMetadata(input: {
  title: string
  description: string
  path: string
  keywords?: string[]
  image?: string
  imageAlt?: string
  noIndex?: boolean
}): Metadata {
  const url = `${SITE_URL}${input.path}`
  const image = input.image || OG
  const alt = input.imageAlt || input.title
  return {
    title: input.title,
    description: input.description,
    keywords: input.keywords,
    alternates: { canonical: url },
    robots: input.noIndex ? { index: false, follow: false } : indexingRobots,
    other: geoMetaTags,
    openGraph: {
      title: input.title,
      description: input.description,
      url,
      siteName: 'Nepatronix',
      locale: 'en_US',
      type: 'website',
      images: [{ url: image, width: 1200, height: 630, alt }],
    },
    twitter: {
      card: 'summary_large_image',
      site: '@nepatronix',
      title: input.title,
      description: input.description,
      images: [image],
    },
  }
}
