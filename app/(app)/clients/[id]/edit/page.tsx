import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/supabase/auth'
import ClientForm from '@/components/clients/ClientForm'
import type { Client } from '@/types/client'

export const dynamic = 'force-dynamic'

export default async function EditClientPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()])
  if (!user) redirect('/login')

  const supabase = await createClient()
  const { data: client } = await supabase
    .from('clients')
    .select('*')
    .eq('id', id)
    .eq('realtor_id', user.id)
    .single()

  if (!client) notFound()

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-normal text-ink sm:text-[2rem]">Editar cliente</h1>
        <p className="mt-1 text-sm text-ink-subtle">{client.name}</p>
      </div>
      <ClientForm client={client as Client} userId={user.id} mode="edit" />
    </div>
  )
}
