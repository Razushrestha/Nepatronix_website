import { SITE_URL, ORG_ID } from './jsonLd'
import { GEO } from './geo'
import { getSeoShopCatalog } from '@/lib/shop/seo-catalog'
import type { getOrgReviewSchema } from './org-reviews'

const ORG_CATALOG_PRODUCT_LIMIT = 24

export async function buildOrgJsonLd(reviewSchema: Awaited<ReturnType<typeof getOrgReviewSchema>>) {
  const catalog = await getSeoShopCatalog()
  const products = catalog.products
  const shopOffers = products.slice(0, ORG_CATALOG_PRODUCT_LIMIT).map((p) => ({
    '@type': 'Offer',
    url: p.url,
    priceCurrency: p.currency,
    ...(p.priceNpr != null ? { price: String(p.priceNpr) } : {}),
    availability: `https://schema.org/${p.availability}`,
    itemOffered: {
      '@type': 'Product',
      name: p.name,
      sku: p.sku,
      url: p.url,
      image: p.image,
      description: p.shortDescription,
      category: p.categoryLabel,
    },
  }))
  const org: Record<string, unknown> = {
    '@type': ['EducationalOrganization', 'LocalBusiness'],
    '@id': ORG_ID,
    name: 'Nepatronix Engineering Solutions',
    legalName: 'Nepatronix Engineering Solution Pvt. Ltd.',
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/logo.png`,
      width: 200,
      height: 60,
    },
    image: `${SITE_URL}/og-banner.png`,
    description:
      "Nepal's IoT, robotics and STEM EdTech company. Hands-on training, STEM lab setup, certified courses, and an online electronics shop with 2-day delivery.",
    telephone: '+977-9803661701',
    email: 'info@nepatronix.org',
    foundingDate: '2021',
    numberOfEmployees: { '@type': 'QuantitativeValue', value: 20 },
    priceRange: 'NPR 5,000 - 50,000',
    address: {
      '@type': 'PostalAddress',
      streetAddress: GEO.street,
      addressLocality: GEO.city,
      addressRegion: 'Bagmati',
      postalCode: GEO.postalCode,
      addressCountry: GEO.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: GEO.latitude,
      longitude: GEO.longitude,
    },
    areaServed: [
      { '@type': 'Country', name: 'Nepal' },
      { '@type': 'City', name: 'Lalitpur' },
      { '@type': 'City', name: 'Kathmandu' },
    ],
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '09:00',
      closes: '18:00',
    },
    sameAs: ['https://www.facebook.com/NepaTronixx', 'https://linkedin.com/company/nepatronix'],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: '+977-9803661701',
        contactType: 'customer service',
        areaServed: 'NP',
        availableLanguage: ['English', 'Nepali'],
      },
    ],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Nepatronix training, services & STEM shop',
      itemListElement: [
        { '@type': 'Offer', itemOffered: { '@type': 'Course', name: 'Certified STEM Education' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Course', name: 'IoT & Robotics Training' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'STEM Lab Setup' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Product Engineering' } },
        {
          '@type': 'Offer',
          url: `${SITE_URL}/shop`,
          itemOffered: {
            '@type': 'OnlineStore',
            name: 'Nepatronix STEM Shop',
            url: `${SITE_URL}/shop`,
            description: `Online-only Arduino, ESP32, sensors and STEM components. 2-day delivery in Nepal. ${products.length.toLocaleString('en-IN')} products across ${catalog.categories.map((c) => `${c.label} (${c.count})`).join(', ')}.`,
          },
        },
        ...shopOffers,
      ],
    },
  }

  if (reviewSchema.aggregateRating) org.aggregateRating = reviewSchema.aggregateRating
  if (reviewSchema.reviews.length) org.review = reviewSchema.reviews

  return {
    '@context': 'https://schema.org',
    '@graph': [
      org,
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'Nepatronix',
        description: 'IoT, robotics, STEM education, and electronics shop in Nepal',
        inLanguage: 'en',
        publisher: { '@id': ORG_ID },
        potentialAction: [
          {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${SITE_URL}/shop?q={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
        ],
      },
    ],
  }
}
