import { NextRequest, NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/mongodb'
import { requireHrSession } from '@/lib/hr/auth'
import { HrAttendance, HrEmployee } from '@/lib/hr/models'
import { dateKey } from '@/lib/hr/attendance-utils'
import { distanceMeters, getClientIpFromHeaders, requireGpsCoordinates } from '@/lib/hr/geo'
import { getEffectiveOfficeCoords, getEffectiveAttendanceStartDate, formatAttendanceStartLabel } from '@/lib/hr/service'
import { getOfficeSettings } from '@/lib/hr/models'

export const runtime = 'nodejs'

function getRequestIp(req: NextRequest): string {
  return getClientIpFromHeaders(req.headers)
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireHrSession()
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    await connectToDatabase()
    const body = await req.json()
    const lat = body.latitude != null ? Number(body.latitude) : undefined
    const lng = body.longitude != null ? Number(body.longitude) : undefined
    const accuracy = body.accuracy != null ? Number(body.accuracy) : undefined

    const loc = requireGpsCoordinates(lat, lng)
    if (!loc.ok) return NextResponse.json({ error: loc.error }, { status: 403 })

    const today = dateKey(new Date())
    const [emp, settings, record] = await Promise.all([
      HrEmployee.findById(session.id).select('_id').lean(),
      getOfficeSettings(),
      HrAttendance.findOne({ employeeId: session.id, date: today }),
    ])
    if (!emp) return NextResponse.json({ error: 'Employee not found' }, { status: 404 })
    const attendanceStartDate = getEffectiveAttendanceStartDate(settings)
    if (today < attendanceStartDate) {
      return NextResponse.json(
        {
          error: `Attendance tracking starts on ${formatAttendanceStartLabel(attendanceStartDate)} (Shrawan 1).`,
        },
        { status: 400 }
      )
    }

    if (!record?.checkIn) {
      return NextResponse.json({ error: 'Check in first before checking out' }, { status: 400 })
    }
    if (record.checkOut) {
      return NextResponse.json({ error: 'Already checked out today' }, { status: 400 })
    }

    const office = getEffectiveOfficeCoords(settings)
    const ip = getRequestIp(req)
    record.checkOut = new Date()
    record.checkOutIp = ip
    record.checkOutLat = lat
    record.checkOutLng = lng
    record.checkOutAccuracy = accuracy
    record.checkOutDistanceM =
      lat != null && lng != null
        ? Math.round(distanceMeters(lat, lng, office.latitude, office.longitude))
        : undefined
    await record.save()

    return NextResponse.json({ success: true, checkOut: record.checkOut })
  } catch (err) {
    console.error('[hr/check-out]', err)
    return NextResponse.json({ error: 'Check-out failed' }, { status: 500 })
  }
}
