export default function SiteLoading() {
  return (
    <div className="min-h-screen bg-white pt-28 px-6">
      <div className="mx-auto max-w-6xl animate-pulse space-y-8">
        <div className="h-12 w-3/4 max-w-xl bg-slate-100 rounded-xl" />
        <div className="h-5 w-full max-w-2xl bg-slate-100 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-48 rounded-2xl bg-slate-100" />
          ))}
        </div>
      </div>
    </div>
  )
}
