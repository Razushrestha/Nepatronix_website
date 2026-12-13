'use client'

import dynamic from 'next/dynamic'

const MahabirChat = dynamic(() => import('./MahabirChat'), { ssr: false })

export function ChatLazy() {
  return <MahabirChat />
}
