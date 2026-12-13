import webpush from 'web-push'
import mongoose from 'mongoose'
import { connectToDatabase } from '@/lib/mongodb'
import { PushSubscription } from './model'

function isObjectIdString(id: string) {
  return mongoose.Types.ObjectId.isValid(id)
}

export type PushPayload = {
  title: string
  body?: string
  url?: string
  tag?: string
}

function vapidReady() {
  const publicKey = process.env.WEB_PUSH_PUBLIC_KEY || process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY || ''
  const privateKey = process.env.WEB_PUSH_PRIVATE_KEY || ''
  if (!publicKey || !privateKey) return false
  webpush.setVapidDetails(
    process.env.WEB_PUSH_SUBJECT || 'mailto:admin@nepatronix.org',
    publicKey,
    privateKey
  )
  return true
}

export function getVapidPublicKey() {
  return process.env.WEB_PUSH_PUBLIC_KEY || process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY || ''
}

export async function sendWebPushToUsers(
  userIds: (string | mongoose.Types.ObjectId)[],
  payload: PushPayload
): Promise<void> {
  if (!vapidReady()) return
  const unique = Array.from(new Set(userIds.map((id) => String(id)).filter(isObjectIdString)))
  if (!unique.length) return

  await connectToDatabase()
  const subs = await PushSubscription.find({
    userId: { $in: unique.map((id) => new mongoose.Types.ObjectId(id)) },
  }).lean()
  if (!subs.length) return

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body || '',
    url: payload.url || '/hr/tasks',
    tag: payload.tag || 'nepatronix-task',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
  })

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body,
          { TTL: 60 * 60 * 12, urgency: 'high' }
        )
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          await PushSubscription.deleteOne({ _id: sub._id })
        }
      }
    })
  )
}
