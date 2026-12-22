import { NextResponse } from 'next/server'
import { jsonCached } from '@/lib/http-cache'
import { connectToDatabase } from '@/lib/mongodb'
import { requireHrSession } from '@/lib/hr/auth'
import { HrAttendance, HrEmployee, HrHoliday, getOfficeSettings } from '@/lib/hr/models'
import {
  dateKey,
  resolveDayAttendanceStatus,
  toEmployeeSchedule,
} from '@/lib/hr/attendance-utils'
import { getEffectiveAttendanceStartDate, formatAttendanceStartLabel } from '@/lib/hr/service'

export const runtime = 'nodejs'

export async function GET() {
  const session = await requireHrSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await connectToDatabase()
  const now = new Date()
  const today = dateKey(now)

  const [emp, settings, record, holiday] = await Promise.all([
    HrEmployee.findById(session.id)
      .select('fullName employeeCode scheduledStart scheduledEnd scheduledDays weeklyOffDay employmentType')
      .lean(),
    getOfficeSettings(),
    HrAttendance.findOne({ employeeId: session.id, date: today })
      .select('date status checkIn checkOut lateMinutes lateDeduction checkInLat checkInLng checkOutLat checkOutLng')
      .lean(),
    HrHoliday.findOne({ date: today }).select('date').lean(),
  ])

  if (!emp) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const attendanceStartDate = getEffectiveAttendanceStartDate(settings)
  const trackingActive = today >= attendanceStartDate
  const holidaySet = new Set(holiday ? [holiday.date] : [])
  const schedule = toEmployeeSchedule(emp)

  let todayRecord = record
    ? {
        status: record.status,
        checkIn: record.checkIn,
        checkOut: record.checkOut,
        lateMinutes: record.lateMinutes,
        lateDeduction: record.lateDeduction,
        checkInLat: record.checkInLat,
        checkInLng: record.checkInLng,
        checkOutLat: record.checkOutLat,
        checkOutLng: record.checkOutLng,
      }
    : null

  if (!todayRecord) {
    todayRecord = {
      status: !trackingActive
        ? 'not_started'
        : resolveDayAttendanceStatus(now, schedule, holidaySet),
      lateMinutes: 0,
      lateDeduction: 0,
    } as typeof todayRecord
  }

  return jsonCached(
    {
      today: todayRecord,
      trackingActive,
      attendanceStartDate,
      attendanceStartLabel: formatAttendanceStartLabel(attendanceStartDate),
      officeName: settings.officeName,
      startTime: settings.startTime,
      endTime: settings.endTime,
    },
    { maxAge: 8 }
  )
}
