import { connectToDatabase } from '@/lib/mongodb'
import { HrEmployee } from '@/lib/hr/models'
import { isValidObjectId } from '@/lib/tasks/service'

export async function resolvePushUserId(session: { id: string; email?: string }) {
  await connectToDatabase()
  if (isValidObjectId(session.id)) {
    const emp = await HrEmployee.findById(session.id).select('_id').lean()
    if (emp) return String(emp._id)
  }
  if (session.email) {
    const emp = await HrEmployee.findOne({ email: session.email.toLowerCase() }).select('_id').lean()
    if (emp) return String(emp._id)
  }
  if (isValidObjectId(session.id)) return session.id
  return null
}
