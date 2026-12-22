export default function AttendanceLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100">
      <div className="text-center">
        <div className="w-10 h-10 border-2 border-slate-200 border-t-[#C1121F] rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-500 mt-3">Loading attendance…</p>
      </div>
    </div>
  )
}
