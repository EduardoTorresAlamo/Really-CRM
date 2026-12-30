import { redirect } from 'next/navigation'
import { getCurrentProfile, getCurrentUser } from '@/lib/supabase/auth'
import Sidebar from '@/components/layout/Sidebar'
import TopBar from '@/components/layout/TopBar'
import BottomNav from '@/components/layout/BottomNav'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const profile = await getCurrentProfile()

  return (
    <div className="flex min-h-[100dvh] bg-canvas">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar profile={profile} />
        <main className="flex-1 overflow-x-hidden px-4 pt-5 pb-28 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-[1360px]">{children}</div>
        </main>
        <BottomNav />
      </div>
    </div>
  )
}
