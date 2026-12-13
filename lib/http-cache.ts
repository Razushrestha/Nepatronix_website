import { NextResponse } from 'next/server'

/** Browser + CDN cache for public marketing pages. */
export const PUBLIC_PAGE_CACHE = 'public, s-maxage=60, stale-while-revalidate=600'

/** Long cache for hashed static assets. */
export const IMMUTABLE_ASSET_CACHE = 'public, max-age=31536000, immutable'

/** Private short cache for authenticated GET APIs (admin, HR, attendance). */
export function privateApiCache(maxAge = 20) {
  return `private, max-age=${maxAge}, stale-while-revalidate=${Math.max(maxAge * 3, 60)}`
}

export function jsonCached(
  data: unknown,
  opts?: { status?: number; maxAge?: number }
) {
  const status = opts?.status ?? 200
  const headers = {
    'Cache-Control': status >= 400 ? 'no-store' : privateApiCache(opts?.maxAge ?? 20),
  }
  return NextResponse.json(data, { status, headers })
}
