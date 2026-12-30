import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/auth'
import ClientForm from '@/components/clients/ClientForm'

export const dynamic = 'force-dynamic'

export default async function NewClientPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-normal text-ink sm:text-[2rem]">Nuevo cliente</h1>
        <p className="mt-1 text-sm text-ink-subtle">
          Guarda lo básico en segundos. Puedes añadir más detalles luego.
        </p>
      </div>
      <ClientForm userId={user.id} mode="create" />
    </div>
  )
}
