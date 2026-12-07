export function googleMapsSearchUrl(lat: number, lng: number) {
  return `https://www.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}`
}

export function googleMapsEmbedUrl(lat: number, lng: number) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}&z=16&output=embed`
}

export function formatCoords(lat: number, lng: number) {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`
}

export function hasGps(lat?: number | null, lng?: number | null) {
  return Number.isFinite(lat) && Number.isFinite(lng)
}
