import { NextResponse } from 'next/server'
import { requireHrSession } from '@/lib/hr/auth'
import { sendWebPushToUsers } from '@/lib/push/send'
import { resolvePushUserId } from '@/lib/push/user'

export const runtime = 'nodejs'

export async function POST() {
  const session = await requireHrSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = await resolvePushUserId(session)
  if (!userId) {
    return NextResponse.json({ error: 'Push is only available for staff accounts' }, { status: 400 })
  }
  await sendWebPushToUsers([userId], {
    title: 'Nepatronix',
    body: 'Task alerts are on. You will get a notification when work is assigned or updated.',
    url: '/hr/tasks',
    tag: 'push-test',
  })
  return NextResponse.json({ ok: true })
}
