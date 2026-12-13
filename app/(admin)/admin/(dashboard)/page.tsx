'use client'
import useSWR from 'swr'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { fetcher, StatusBadge, timeAgo, adminCard } from '@/app/(admin)/components/ui'
import { collectionMap } from '@/lib/admin-collections'

const DashboardCharts = dynamic(() => import('./DashboardCharts'), {
  ssr: false,
  loading: () => <div className="h-72 bg-white border border-slate-100 rounded-2xl animate-pulse" />,
})

interface Stats {
  kpis: Record<string, number>
  enrollmentStatus: { status: string; count: number }[]
  certStatus: { status: string; count: number }[]
  series: { date: string; enrollments: number; certifications: number }[]
  recent: {
    enrollments: { _id: string; fullName: string; courseName: string; status: string; createdAt: string }[]
    certifications: { _id: string; applicantName: string; courseName: string; status: string; submittedAt: string }[]
    messages: { _id: string; name: string; email: string; status: string; createdAt: string }[]
  }
}

function KpiCard({ label, value, sub, href, accent }: { label: string; value: number; sub?: string; href?: string; accent: string }) {
  const inner = (
    <div className={`${adminCard} p-5 hover:border-slate-300 transition-colors h-full`}>
      <p className="text-slate-500 text-xs">{label}</p>
      <p className={`text-3xl font-bold mt-2 ${accent}`}>{value ?? 0}</p>
      {sub && <p className="text-slate-400 text-xs mt-1">{sub}</p>}
    </div>
  )
  return href ? <Link href={href}>{inner}</Link> : inner
}

export default function AdminDashboard() {
  const { data } = useSWR<Stats>('/api/admin/stats', fetcher, {
    refreshInterval: 120000,
    revalidateOnFocus: false,
    keepPreviousData: true,
  })
  const k = data?.kpis

  return (
    <div className="p-6 lg:p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-slate-500 text-sm mt-1">Live overview of your website and operations</p>
      </div>

      <Link
        href="/admin/hr"
        className={`${adminCard} flex flex-wrap items-center justify-between gap-4 p-5 border-[#C1121F]/20 bg-gradient-to-r from-[#C1121F]/5 to-transparent hover:border-[#C1121F]/40 transition-colors`}
      >
        <div>
          <p className="text-xs font-bold text-[#C1121F] uppercase tracking-widest">Staff & HR</p>
          <h2 className="text-slate-900 font-semibold mt-1">HR Management</h2>
          <p className="text-slate-500 text-sm mt-1">Employees, attendance, leave, and office settings — managed from admin only</p>
        </div>
        <span className="text-sm font-semibold text-[#C1121F] shrink-0">Open HR →</span>
      </Link>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        <KpiCard label="Enrollments" value={k?.totalEnrollments ?? 0} sub={`${k?.pendingEnrollments ?? 0} pending`} href="/admin/c/enrollments" accent="text-blue-600" />
        <KpiCard label="Certifications" value={k?.totalCertifications ?? 0} sub={`${k?.pendingCertifications ?? 0} pending`} href="/admin/c/certifications" accent="text-purple-600" />
        <KpiCard label="Shop products" value={k?.totalShopProducts ?? 0} href="/admin/c/shopproducts" accent="text-teal-600" />
        <KpiCard label="Shop orders" value={k?.totalShopOrders ?? 0} href="/admin/c/shoporders" accent="text-indigo-600" />
        <KpiCard label="Courses" value={k?.totalCourses ?? 0} href="/admin/c/courses" accent="text-emerald-600" />
        <KpiCard label="Blog Posts" value={k?.totalPosts ?? 0} href="/admin/c/posts" accent="text-orange-600" />
        <KpiCard label="Subscribers" value={k?.totalSubscribers ?? 0} href="/admin/c/subscribers" accent="text-pink-600" />
        <KpiCard label="New Messages" value={k?.newMessages ?? 0} href="/admin/c/contactforms" accent="text-amber-600" />
      </div>

      {data ? (
        <DashboardCharts series={data.series} enrollmentStatus={data.enrollmentStatus} />
      ) : (
        <div className="h-72 bg-white border border-slate-100 rounded-2xl animate-pulse" />
      )}

      {/* Recent activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <RecentPanel
          title="Recent Enrollments"
          href="/admin/c/enrollments"
          dot="bg-blue-400"
          items={(data?.recent.enrollments || []).map((e) => ({
            id: e._id, title: e.fullName, sub: e.courseName, status: e.status, time: e.createdAt,
            statusOptions: collectionMap.enrollments.statusOptions,
            link: `/admin/c/enrollments/${e._id}`,
          }))}
        />
        <RecentPanel
          title="Recent Certifications"
          href="/admin/c/certifications"
          dot="bg-purple-400"
          items={(data?.recent.certifications || []).map((c) => ({
            id: c._id, title: c.applicantName, sub: c.courseName, status: c.status, time: c.submittedAt,
            statusOptions: collectionMap.certifications.statusOptions,
            link: `/admin/c/certifications/${c._id}`,
          }))}
        />
        <RecentPanel
          title="Recent Messages"
          href="/admin/c/contactforms"
          dot="bg-yellow-400"
          items={(data?.recent.messages || []).map((m) => ({
            id: m._id, title: m.name || m.email, sub: m.email, status: m.status, time: m.createdAt,
            statusOptions: collectionMap.contactforms.statusOptions,
            link: `/admin/c/contactforms/${m._id}`,
          }))}
        />
      </div>
    </div>
  )
}

function RecentPanel({
  title, href, dot, items,
}: {
  title: string; href: string; dot: string
  items: { id: string; title: string; sub: string; status: string; time: string; statusOptions?: { value: string; label: string; color: string }[]; link: string }[]
}) {
  return (
    <div className={`${adminCard} p-6`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${dot}`} />
          <h2 className="text-slate-900 font-semibold text-sm">{title}</h2>
        </div>
        <Link href={href} className="text-xs text-[#C1121F] hover:underline">View all →</Link>
      </div>
      <div className="space-y-2">
        {items.length === 0 && <p className="text-slate-500 text-sm">Nothing yet.</p>}
        {items.map((it) => (
          <Link key={it.id} href={it.link} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-xl hover:bg-slate-100 transition-colors">
            <div className="min-w-0 flex-1">
              <p className="text-slate-900 text-sm font-medium truncate">{it.title}</p>
              <p className="text-slate-500 text-xs truncate">{it.sub}</p>
            </div>
            <div className="flex flex-col items-end gap-1 ml-3 shrink-0">
              <StatusBadge value={it.status} options={it.statusOptions} />
              <span className="text-slate-400 text-[10px]">{timeAgo(it.time)}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
