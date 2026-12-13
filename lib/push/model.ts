import mongoose, { Schema, model, models, type Model } from 'mongoose'

function makeModel<T>(name: string, schema: Schema): Model<T> {
  return (models[name] as Model<T>) || model<T>(name, schema)
}

export interface PushSubscriptionDoc {
  _id: mongoose.Types.ObjectId
  userId: mongoose.Types.ObjectId
  endpoint: string
  p256dh: string
  auth: string
  userAgent?: string
  createdAt: Date
  updatedAt: Date
}

const PushSubscriptionSchema = new Schema<PushSubscriptionDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'HrEmployee', required: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
    userAgent: String,
  },
  { timestamps: true }
)

export const PushSubscription = makeModel<PushSubscriptionDoc>(
  'PushSubscription',
  PushSubscriptionSchema
)
