import { formatCoords, googleMapsEmbedUrl, googleMapsSearchUrl, hasGps } from '@/lib/hr/maps'

export function AttendanceMapLink({
  lat,
  lng,
  label = 'Open in Google Maps',
}: {
  lat?: number | null
  lng?: number | null
  label?: string
}) {
  if (!hasGps(lat, lng)) return <span className="text-slate-400">—</span>
  return (
    <a
      href={googleMapsSearchUrl(lat!, lng!)}
      target="_blank"
      rel="noreferrer"
      className="text-[#C1121F] hover:underline text-xs font-medium tabular-nums"
      title={formatCoords(lat!, lng!)}
    >
      {label}
    </a>
  )
}

export function AttendanceMapEmbed({
  lat,
  lng,
  title = 'Attendance location',
}: {
  lat?: number | null
  lng?: number | null
  title?: string
}) {
  if (!hasGps(lat, lng)) return null
  return (
    <div className="space-y-2">
      <iframe
        title={title}
        src={googleMapsEmbedUrl(lat!, lng!)}
        className="h-48 w-full rounded-xl border border-slate-200"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
      <p className="text-[11px] text-slate-500 tabular-nums">
        {formatCoords(lat!, lng!)} ·{' '}
        <a href={googleMapsSearchUrl(lat!, lng!)} target="_blank" rel="noreferrer" className="text-[#C1121F] hover:underline">
          Open in Google Maps
        </a>
      </p>
    </div>
  )
}
