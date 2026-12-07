/** Haversine distance in meters between two GPS points. */
export function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function normalizeClientIp(raw: string | null): string {
  if (!raw) return ''
  const first = raw.split(',')[0]?.trim() || ''
  if (first.startsWith('::ffff:')) return first.slice(7)
  return first
}

/** Best-effort client IP (Cloudflare → nginx → Node). */
export function getClientIpFromHeaders(headers: {
  get(name: string): string | null
}): string {
  const candidates = [
    headers.get('cf-connecting-ip'),
    headers.get('true-client-ip'),
    headers.get('x-real-ip'),
    headers.get('x-forwarded-for'),
  ]
  for (const raw of candidates) {
    const ip = normalizeClientIp(raw)
    if (ip) return ip
  }
  return ''
}

export function isIpAllowed(clientIp: string, allowedIps: string[]): boolean {
  if (!clientIp) return false
  const normalized = normalizeClientIp(clientIp)
  for (const allowed of allowedIps) {
    const a = allowed.trim()
    if (!a) continue
    if (a === normalized) return true
    if (a.endsWith('*') && normalized.startsWith(a.slice(0, -1))) return true
  }
  return false
}

export type LocationValidation = { ok: true } | { ok: false; error: string }

/** Require a real GPS fix. Check-in is allowed from any location. */
export function requireGpsCoordinates(latitude?: number, longitude?: number): LocationValidation {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return { ok: false, error: 'GPS location is required — allow location access in your browser' }
  }
  if (Math.abs(latitude!) > 90 || Math.abs(longitude!) > 180) {
    return { ok: false, error: 'Invalid GPS coordinates. Enable location and try again.' }
  }
  if (latitude === 0 && longitude === 0) {
    return { ok: false, error: 'Invalid GPS coordinates. Enable location and try again.' }
  }
  return { ok: true }
}

/**
 * Attendance records GPS only — no office geofence and no Wi‑Fi IP lock.
 * Staff can check in from any location; lat/lng are stored for the map.
 */
export function validateAttendanceLocation(input: {
  clientIp?: string
  allowedIps?: string[]
  latitude: number
  longitude: number
  accuracy?: number
  officeLat?: number
  officeLng?: number
  radiusMeters?: number
  requireGps?: boolean
}): LocationValidation {
  return requireGpsCoordinates(input.latitude, input.longitude)
}
