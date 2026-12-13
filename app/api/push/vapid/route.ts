import { NextResponse } from 'next/server'
import { getVapidPublicKey } from '@/lib/push/send'

export const runtime = 'nodejs'

export async function GET() {
  const publicKey = getVapidPublicKey()
  if (!publicKey) {
    return NextResponse.json({ error: 'Push is not configured' }, { status: 503 })
  }
  return NextResponse.json({ publicKey })
}
