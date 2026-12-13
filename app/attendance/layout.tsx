import type { Metadata } from 'next'
import '@/app/(hr)/hr-theme.css'
import { AppCacheProvider } from '@/app/components/AppCacheProvider'
import { EnablePush } from '@/app/components/EnablePush'

export const metadata: Metadata = {
  title: 'Staff Attendance',
  description: 'Nepatronix employee attendance check-in',
  robots: 'noindex,nofollow',
}

export default function AttendanceLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppCacheProvider>
      <div className="hr-theme min-h-screen bg-slate-100">{children}</div>
      <EnablePush />
    </AppCacheProvider>
  )
}
