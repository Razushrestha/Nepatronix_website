'use client'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { adminCard } from '@/app/(admin)/components/ui'

const PIE_COLORS = ['#eab308', '#3b82f6', '#22c55e', '#a855f7', '#ef4444', '#64748b']
const chartTooltip = { background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, fontSize: 12, color: '#0f172a' }

export default function DashboardCharts({
  series,
  enrollmentStatus,
}: {
  series: { date: string; enrollments: number; certifications: number }[]
  enrollmentStatus: { status: string; count: number }[]
}) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <div className={`xl:col-span-2 ${adminCard} p-6`}>
        <h2 className="text-slate-900 font-semibold mb-1">Activity — last 30 days</h2>
        <p className="text-slate-500 text-xs mb-4">New enrollments and certification applications per day</p>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={series} margin={{ left: -20, right: 10, top: 10 }}>
            <defs>
              <linearGradient id="gEnroll" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gCert" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#a855f7" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 10 }} tickFormatter={(d) => d.slice(5)} interval={4} />
            <YAxis tick={{ fill: '#64748b', fontSize: 10 }} allowDecimals={false} />
            <Tooltip contentStyle={chartTooltip} />
            <Area type="monotone" dataKey="enrollments" stroke="#3b82f6" fill="url(#gEnroll)" strokeWidth={2} />
            <Area type="monotone" dataKey="certifications" stroke="#a855f7" fill="url(#gCert)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className={`${adminCard} p-6`}>
        <h2 className="text-slate-900 font-semibold mb-4">Enrollment status</h2>
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie data={enrollmentStatus} dataKey="count" nameKey="status" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3}>
              {enrollmentStatus.map((_, i) => (
                <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} stroke="none" />
              ))}
            </Pie>
            <Legend wrapperStyle={{ fontSize: 11, textTransform: 'capitalize' }} />
            <Tooltip contentStyle={chartTooltip} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
