import { redirect } from 'next/navigation'
import { getCurrentProfile, getCurrentUser } from '@/lib/supabase/auth'
import ProfileForm from '@/components/profile/ProfileForm'

export const dynamic = 'force-dynamic'

export default async function ProfilePage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const profile = await getCurrentProfile()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-normal text-ink sm:text-[2rem]">Mi perfil y ajustes</h1>
        <p className="mt-1 text-sm text-ink-subtle">
          Tus datos de contacto y preferencias de recordatorios
        </p>
      </div>
      <ProfileForm
        profile={profile}
        userId={user.id}
        authEmail={user.email ?? profile?.email ?? ''}
      />
    </div>
  )
}
