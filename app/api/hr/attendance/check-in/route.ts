import { NextRequest, NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/mongodb'
import { requireHrSession } from '@/lib/hr/auth'
import {
  HrAttendance,
  HrEmployee,
  HrHoliday,
  HrLeaveRequest,
  getOfficeSettings,
} from '@/lib/hr/models'
import {
  calcLateDeduction,
  calcLateMinutes,
  countWorkingDaysInMonth,
  dateKey,
  isScheduledWorkday,
  monthPrefixRange,
  scheduledHoursForType,
  toEmployeeSchedule,
} from '@/lib/hr/attendance-utils'
import { distanceMeters, getClientIpFromHeaders, requireGpsCoordinates } from '@/lib/hr/geo'
import { getEffectiveOfficeCoords, getEffectiveAttendanceStartDate, formatAttendanceStartLabel } from '@/lib/hr/service'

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

    const now = new Date()
    const today = dateKey(now)

    const [emp, settings] = await Promise.all([
      HrEmployee.findById(session.id).lean(),
      getOfficeSettings(),
    ])
    if (!emp) return NextResponse.json({ error: 'Employee not found' }, { status: 404 })

    const attendanceStartDate = getEffectiveAttendanceStartDate(settings)

    if (today < attendanceStartDate) {
      return NextResponse.json(
        {
          error: `Attendance tracking starts on ${formatAttendanceStartLabel(attendanceStartDate)} (Shrawan 1). Check-in opens from that date — earlier days are not counted.`,
        },
        { status: 400 }
      )
    }

    const schedule = toEmployeeSchedule(emp)

    if (!isScheduledWorkday(now, schedule)) {
      return NextResponse.json({ error: 'Today is not a scheduled work day for you' }, { status: 400 })
    }

    const [holiday, approvedLeave, existing] = await Promise.all([
      HrHoliday.findOne({ date: today }).select('_id').lean(),
      HrLeaveRequest.findOne({
        employeeId: emp._id,
        status: 'approved',
        fromDate: { $lte: today },
        toDate: { $gte: today },
      })
        .select('_id')
        .lean(),
      HrAttendance.findOne({ employeeId: emp._id, date: today }),
    ])
    if (holiday) {
      return NextResponse.json({ error: 'Today is a public holiday' }, { status: 400 })
    }
    if (approvedLeave) {
      return NextResponse.json({ error: 'You are on approved leave today' }, { status: 400 })
    }

    let record = existing
    if (record?.checkIn) {
      return NextResponse.json({ error: 'Already checked in today' }, { status: 400 })
    }

    const scheduledStart = emp.scheduledStart || settings.startTime || '10:00'
    const lateMinutes = calcLateMinutes(now, scheduledStart, settings.graceMinutes || 0)
    const year = now.getFullYear()
    const month = now.getMonth()
    let lateDeduction = 0
    if (lateMinutes > 0) {
      const holidays = await HrHoliday.find({
        date: monthPrefixRange(`${year}-${String(month + 1).padStart(2, '0')}`),
      })
        .select('date')
        .lean()
      const holidaySet = new Set(holidays.map((h) => h.date))
      const workingDays = countWorkingDaysInMonth(
        year,
        month,
        schedule,
        holidaySet,
        attendanceStartDate.slice(0, 7) === `${year}-${String(month + 1).padStart(2, '0')}` ? attendanceStartDate : undefined
      )
      const hours = scheduledHoursForType(emp.employmentType, emp.scheduledHoursPerDay)
      lateDeduction = calcLateDeduction(lateMinutes, emp.monthlyPay, workingDays, hours)
    }

    const ip = getRequestIp(req)
    const office = getEffectiveOfficeCoords(settings)
    const payload = {
      employeeId: emp._id,
      department: emp.department,
      date: today,
      status: lateMinutes > 120 ? 'half_day' : 'present',
      scheduledStart: emp.scheduledStart,
      scheduledEnd: emp.scheduledEnd,
      checkIn: now,
      lateMinutes,
      lateDeduction,
      checkInIp: ip,
      checkInLat: lat,
      checkInLng: lng,
      checkInAccuracy: accuracy,
      checkInDistanceM:
        lat != null && lng != null
          ? Math.round(distanceMeters(lat, lng, office.latitude, office.longitude))
          : undefined,
    }

    if (record) {
      Object.assign(record, payload)
      await record.save()
    } else {
      record = await HrAttendance.create(payload)
    }

    return NextResponse.json({
      success: true,
      checkIn: record.checkIn,
      lateMinutes: record.lateMinutes,
      lateDeduction: record.lateDeduction,
      message:
        lateMinutes > 0
          ? `Checked in ${lateMinutes} min late. Deduction: NPR ${lateDeduction}`
          : 'Checked in on time',
    })
  } catch (err) {
    console.error('[hr/check-in]', err)
    return NextResponse.json({ error: 'Check-in failed' }, { status: 500 })
  }
}
