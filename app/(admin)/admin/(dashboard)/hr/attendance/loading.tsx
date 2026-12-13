export default function AdminAttendanceLoading() {
  return (
    <div className="p-6 lg:p-8 space-y-6 animate-pulse">
      <div className="h-7 w-56 bg-slate-200 rounded-lg" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 bg-white border border-slate-100 rounded-2xl" />
        ))}
      </div>
      <div className="h-96 bg-white border border-slate-100 rounded-2xl" />
    </div>
  )
}
