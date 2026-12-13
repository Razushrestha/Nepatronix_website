'use client'

import { SWRConfig } from 'swr'

const memoryCache = new Map()

async function cachedFetcher(url: string) {
  const res = await fetch(url, { credentials: 'same-origin' })
  if (!res.ok) {
    let msg = `Request failed (${res.status})`
    try {
      const d = await res.json()
      if (d?.error) msg = d.error
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json()
}

export function AppCacheProvider({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig
      value={{
        provider: () => memoryCache,
        fetcher: cachedFetcher,
        dedupingInterval: 5000,
        focusThrottleInterval: 60000,
        revalidateOnFocus: false,
        revalidateOnReconnect: true,
        keepPreviousData: true,
      }}
    >
      {children}
    </SWRConfig>
  )
}
