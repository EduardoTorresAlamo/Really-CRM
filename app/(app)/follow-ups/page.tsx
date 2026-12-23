import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/supabase/auth'
import FollowUpsHub, {
  type FollowUpWithClient,
  type SimpleClientOption,
} from '@/components/follow-ups/FollowUpsHub'

export const dynamic = 'force-dynamic'

export default async function FollowUpsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const params = await searchParams
  const supabase = await createClient()

  const [{ data: followUps }, { data: clients }] = await Promise.all([
    supabase
      .from('follow_ups')
      .select('*, clients(id, name, phone, email)')
      .eq('realtor_id', user.id)
      .order('completed', { ascending: true })
      .order('scheduled_date', { ascending: true })
      .limit(100),
    supabase
      .from('clients')
      .select('id, name')
      .eq('realtor_id', user.id)
      .order('name', { ascending: true })
      .limit(200),
  ])

  const list = (followUps ?? []) as unknown as FollowUpWithClient[]
  const stateKey = list.map((f) => `${f.id}:${f.updated_at}`).join('|')

  return (
    <FollowUpsHub
      key={stateKey}
      initialFollowUps={list}
      clients={(clients ?? []) as SimpleClientOption[]}
      openNewOnMount={params.new === '1'}
    />
  )
}
