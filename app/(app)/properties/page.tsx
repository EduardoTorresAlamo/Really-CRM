import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/supabase/auth'
import PropertiesHub from '@/components/properties/PropertiesHub'
import type { Property } from '@/types/property'

export const dynamic = 'force-dynamic'

export default async function PropertiesPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; new?: string }>
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams])
  if (!user) redirect('/login')

  const supabase = await createClient()
  const [{ data: properties }, { count: activeBuyersCount }] = await Promise.all([
    supabase
      .from('properties')
      .select('*')
      .eq('realtor_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('clients')
      .select('id', { count: 'exact', head: true })
      .eq('realtor_id', user.id)
      .eq('client_type', 'buyer')
      .eq('status', 'active'),
  ])

  const list = (properties ?? []) as Property[]
  const stateKey = list.map((p) => `${p.id}:${p.updated_at}`).join('|')

  return (
    <PropertiesHub
      key={stateKey}
      initialProperties={list}
      activeBuyersCount={activeBuyersCount ?? 0}
      initialMode={params.mode === 'quick' ? 'quick' : 'saved'}
      openNewOnMount={params.new === '1'}
    />
  )
}
