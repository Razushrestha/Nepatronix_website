export default function ShopLoading() {
  return (
    <div className="min-h-screen bg-white pt-32 px-6">
      <div className="mx-auto max-w-6xl animate-pulse space-y-8">
        <div className="h-10 w-64 bg-slate-100 rounded-lg mx-auto" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-64 rounded-2xl bg-slate-100" />
          ))}
        </div>
      </div>
    </div>
  )
}
