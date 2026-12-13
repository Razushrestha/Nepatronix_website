import { redirect } from 'next/navigation'
import { getHrSession } from '@/lib/hr/auth'
import HrSidebar from '@/app/(hr)/components/HrSidebar'
import { HrUiProvider } from '@/lib/hr/ui-context'
import { AppCacheProvider } from '@/app/components/AppCacheProvider'
import { EnablePush } from '@/app/components/EnablePush'

export default async function HrPortalLayout({ children }: { children: React.ReactNode }) {
  const user = await getHrSession()
  if (!user) redirect('/hr/login')

  return (
    <AppCacheProvider>
      <HrUiProvider root="portal">
        <div className="hr-theme flex min-h-screen bg-slate-100">
          <HrSidebar user={user} />
          <main className="flex-1 min-w-0 overflow-auto">{children}</main>
        </div>
        <EnablePush />
      </HrUiProvider>
    </AppCacheProvider>
  )
}
