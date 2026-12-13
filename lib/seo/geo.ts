/** Local SEO / GEO signals for Lalitpur HQ. */
export const GEO = {
  country: 'NP',
  region: 'NP-P3',
  placename: 'Lalitpur',
  city: 'Lalitpur',
  valley: 'Kathmandu Valley',
  street: 'Kupondole',
  postalCode: '44700',
  latitude: 27.6858125,
  longitude: 85.3165781,
  icbm: '27.6858125, 85.3165781',
  address: 'Kupondole, Lalitpur, Bagmati, Nepal',
} as const

export const GEO_KEYWORDS = [
  'STEM education Nepal',
  'IoT training Kathmandu',
  'robotics workshop Lalitpur',
  'Arduino shop Nepal',
  'electronics components Kupondole',
  'STEM lab setup Kathmandu Valley',
  'buy ESP32 Nepal',
]

export const geoMetaTags = {
  'geo.region': GEO.region,
  'geo.placename': GEO.placename,
  'geo.position': `${GEO.latitude};${GEO.longitude}`,
  ICBM: GEO.icbm,
}
