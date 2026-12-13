import { NextRequest, NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/mongodb'
import { requireHrSession } from '@/lib/hr/auth'
import { toObjectId } from '@/lib/tasks/service'
import { PushSubscription } from '@/lib/push/model'
import { resolvePushUserId } from '@/lib/push/user'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  const session = await requireHrSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = await resolvePushUserId(session)
  if (!userId) {
    return NextResponse.json({ error: 'Push is only available for staff accounts' }, { status: 400 })
  }

  const body = await req.json().catch(() => null)
  const endpoint = String(body?.endpoint || '')
  const p256dh = String(body?.keys?.p256dh || '')
  const auth = String(body?.keys?.auth || '')
  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ error: 'Invalid subscription' }, { status: 400 })
  }

  await connectToDatabase()
  await PushSubscription.findOneAndUpdate(
    { endpoint },
    {
      $set: {
        userId: toObjectId(userId),
        endpoint,
        p256dh,
        auth,
        userAgent: req.headers.get('user-agent') || '',
      },
    },
    { upsert: true, new: true }
  )
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const session = await requireHrSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null)
  const endpoint = String(body?.endpoint || '')
  await connectToDatabase()
  if (endpoint) {
    await PushSubscription.deleteOne({ endpoint })
  } else {
    const userId = await resolvePushUserId(session)
    if (userId) await PushSubscription.deleteMany({ userId: toObjectId(userId) })
  }
  return NextResponse.json({ ok: true })
}
