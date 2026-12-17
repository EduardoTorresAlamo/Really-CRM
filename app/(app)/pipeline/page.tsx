import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/supabase/auth'
import PipelineBoard from '@/components/pipeline/PipelineBoard'
import type { Client } from '@/types/client'

export const dynamic = 'force-dynamic'

export default async function PipelinePage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const supabase = await createClient()
  const { data: clients } = await supabase
    .from('clients')
    .select('id, name, email, phone, stage, client_type, status')
    .eq('realtor_id', user.id)
    .order('created_at', { ascending: false })
    .limit(200)

  const list = (clients ?? []) as Client[]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-normal text-ink sm:text-[2rem]">Proceso de venta</h1>
        <p className="mt-1 text-sm text-ink-subtle">
          {list.length} cliente{list.length === 1 ? '' : 's'} organizados por etapa
        </p>
      </div>

      <PipelineBoard initialClients={list} />
    </div>
  )
}
