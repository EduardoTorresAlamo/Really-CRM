import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/supabase/auth'
import SelectableClientList from '@/components/clients/SelectableClientList'
import ClientFilters from '@/components/clients/ClientFilters'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Plus } from 'lucide-react'
import type { Client, ClientStatus, ClientType } from '@/types/client'

export const dynamic = 'force-dynamic'

interface SearchParams {
  search?: string
  status?: string
  type?: string
  page?: string
}

const PAGE_SIZE = 25
const VALID_STATUSES = new Set<ClientStatus>(['active', 'inactive', 'closed'])
const VALID_TYPES = new Set<ClientType>(['buyer', 'seller'])

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const supabase = await createClient()
  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1)
  const from = (page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  let query = supabase
    .from('clients')
    .select(
      'id, realtor_id, client_type, status, stage, name, email, phone, budget_min, budget_max, preferred_locations, email_opt_out, created_at, updated_at',
      { count: 'exact' }
    )
    .eq('realtor_id', user.id)
    .order('created_at', { ascending: false })

  const searchTerm = params.search?.trim()
  if (searchTerm) {
    const escaped = searchTerm.replace(/[\\%_]/g, (ch) => `\\${ch}`)
    query = query.ilike('name', `%${escaped}%`)
  }
  if (params.status && VALID_STATUSES.has(params.status as ClientStatus)) {
    query = query.eq('status', params.status)
  }
  if (params.type && VALID_TYPES.has(params.type as ClientType)) {
    query = query.eq('client_type', params.type)
  }

  const { data: clients, count } = await query.range(from, to)

  const total = count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const hasActiveFilters = Boolean(
    searchTerm ||
      (params.status && VALID_STATUSES.has(params.status as ClientStatus)) ||
      (params.type && VALID_TYPES.has(params.type as ClientType))
  )

  const buildPageHref = (p: number) => {
    const sp = new URLSearchParams()
    if (searchTerm) sp.set('search', searchTerm)
    if (params.status && VALID_STATUSES.has(params.status as ClientStatus)) {
      sp.set('status', params.status)
    }
    if (params.type && VALID_TYPES.has(params.type as ClientType)) {
      sp.set('type', params.type)
    }
    sp.set('page', String(p))
    return `/clients?${sp.toString()}`
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-normal text-ink sm:text-[2rem]">Clientes</h1>
          <p className="mt-1 text-sm text-ink-subtle">
            {total} cliente{total === 1 ? '' : 's'} en tu cartera
          </p>
        </div>
        <Link href="/clients/new" className={cn(buttonVariants({ size: 'lg' }))}>
          <Plus className="h-4 w-4" />
          Nuevo cliente
        </Link>
      </div>

      <Suspense>
        <ClientFilters />
      </Suspense>

      <SelectableClientList
        clients={(clients ?? []) as Client[]}
        hasActiveFilters={hasActiveFilters}
      />

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-sm text-ink-subtle">
            Página {page} de {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={buildPageHref(page - 1)}
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                Anterior
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={buildPageHref(page + 1)}
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                Siguiente
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
