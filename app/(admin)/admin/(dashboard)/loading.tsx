export default function AdminLoading() {
  return (
    <div className="p-6 lg:p-8 space-y-6 animate-pulse">
      <div className="h-7 w-48 bg-slate-200 rounded-lg" />
      <div className="h-4 w-80 bg-slate-100 rounded" />
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-24 bg-white border border-slate-100 rounded-2xl" />
        ))}
      </div>
      <div className="h-72 bg-white border border-slate-100 rounded-2xl" />
    </div>
  )
}
