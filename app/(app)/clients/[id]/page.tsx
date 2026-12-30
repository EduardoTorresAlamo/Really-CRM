import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/supabase/auth'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import ClientDetailHeader from '@/components/clients/ClientDetailHeader'
import InfoTab from '@/components/clients/tabs/InfoTab'
import DocumentsTab from '@/components/clients/tabs/DocumentsTab'
import FollowUpsTab from '@/components/clients/tabs/FollowUpsTab'
import HistoryTab from '@/components/clients/tabs/HistoryTab'
import type { Client } from '@/types/client'
import type { Document } from '@/types/document'
import type { FollowUp } from '@/types/followUp'
import type { ClientHistory } from '@/types/clientHistory'

export const dynamic = 'force-dynamic'

const VALID_TABS = new Set(['info', 'followups', 'documents', 'history'])

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const [{ id }, sp, user] = await Promise.all([params, searchParams, getCurrentUser()])
  if (!user) redirect('/login')

  const supabase = await createClient()

  const [clientResult, docsResult, followUpsResult, historyResult] = await Promise.all([
    supabase
      .from('clients')
      .select('*')
      .eq('id', id)
      .eq('realtor_id', user.id)
      .single(),
    supabase
      .from('documents')
      .select('*')
      .eq('client_id', id)
      .eq('realtor_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('follow_ups')
      .select('*')
      .eq('client_id', id)
      .eq('realtor_id', user.id)
      .order('scheduled_date', { ascending: false })
      .limit(50),
    supabase
      .from('client_history')
      .select('*')
      .eq('client_id', id)
      .eq('realtor_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50),
  ])

  if (!clientResult.data) notFound()

  const client = clientResult.data as Client
  const docs = (docsResult.data ?? []) as Document[]
  const followUps = (followUpsResult.data ?? []) as FollowUp[]
  const history = (historyResult.data ?? []) as ClientHistory[]
  const pendingFollowUpsCount = followUps.filter((f) => !f.completed).length

  const defaultTab = sp.tab && VALID_TABS.has(sp.tab) ? sp.tab : 'info'

  return (
    <div className="space-y-5">
      <ClientDetailHeader client={client} />

      <Tabs defaultValue={defaultTab}>
        <TabsList className="w-full justify-start sm:w-fit">
          <TabsTrigger value="info">Resumen</TabsTrigger>
          <TabsTrigger value="followups">
            Seguimientos
            {pendingFollowUpsCount > 0 && (
              <span className="ml-1 text-xs">({pendingFollowUpsCount})</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="documents">
            Documentos
            {docs.length > 0 && <span className="ml-1 text-xs">({docs.length})</span>}
          </TabsTrigger>
          <TabsTrigger value="history">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="mt-4">
          <InfoTab client={client} />
        </TabsContent>

        <TabsContent value="followups" className="mt-4">
          <FollowUpsTab
            initialFollowUps={followUps}
            clientId={id}
            clientName={client.name}
            clientPhone={client.phone}
            realtorId={user.id}
          />
        </TabsContent>

        <TabsContent value="documents" className="mt-4">
          <DocumentsTab initialDocs={docs} clientId={id} realtorId={user.id} />
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <HistoryTab history={history} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
