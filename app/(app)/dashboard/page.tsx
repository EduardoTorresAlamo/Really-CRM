import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile, getCurrentUser } from '@/lib/supabase/auth'
import StatsCards from '@/components/dashboard/StatsCards'
import TodayFollowUps, { type FollowUpItem } from '@/components/dashboard/TodayFollowUps'
import RecentClients from '@/components/dashboard/RecentClients'
import { formatHeaderDatePR, getTodayInPR } from '@/lib/timezone'
import { Building2, Sparkles, UserPlus } from 'lucide-react'
import type { Client } from '@/types/client'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [supabase, profile] = await Promise.all([createClient(), getCurrentProfile()])
  const todayPR = getTodayInPR()

  const [statsRes, followUpsRes, recentClientsRes] = await Promise.all([
    supabase.rpc('get_dashboard_stats', { p_today: todayPR }),
    supabase
      .from('follow_ups')
      .select('id, scheduled_date, notes, clients(id, name, phone, email)')
      .eq('realtor_id', user.id)
      .eq('completed', false)
      .lte('scheduled_date', todayPR)
      .order('scheduled_date', { ascending: true })
      .limit(20),
    supabase
      .from('clients')
      .select('id, realtor_id, client_type, status, stage, name, email, phone, created_at, updated_at')
      .eq('realtor_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
  ])

  const statsObj = (statsRes.data ?? {}) as {
    totalClients?: number
    activeBuyers?: number
    activeSellers?: number
    overdueFollowUps?: number
    totalProperties?: number
  }

  let totalProperties = statsObj.totalProperties
  if (totalProperties === undefined) {
    const { count } = await supabase
      .from('properties')
      .select('id', { count: 'exact', head: true })
      .eq('realtor_id', user.id)
      .in('status', ['available', 'pending'])
    totalProperties = count ?? 0
  }

  const totalClients = statsObj.totalClients ?? 0
  const activeBuyers = statsObj.activeBuyers ?? 0
  const overdueFollowUps = statsObj.overdueFollowUps ?? 0

  const firstName = profile?.name?.trim().split(/\s+/)[0]
  const greeting = firstName ? `¡Hola, ${firstName}!` : 'Tu día de hoy'
  const isBrandNew = totalClients === 0 && totalProperties === 0

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-subtle">
            {formatHeaderDatePR()}
          </p>
          <h1 className="mt-1 text-2xl font-normal leading-tight text-ink sm:text-[2rem]">
            {greeting}
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Link
            href="/clients/new"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-ink px-3.5 text-sm font-medium text-white transition-colors hover:bg-interaction sm:px-4"
          >
            <UserPlus className="h-4 w-4 shrink-0" />
            <span>+ Cliente</span>
          </Link>
          <Link
            href="/properties?new=1"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-hairline bg-surface px-3.5 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft sm:px-4"
          >
            <Building2 className="h-4 w-4 shrink-0" />
            <span>+ Propiedad</span>
          </Link>
        </div>
      </header>

      {isBrandNew && (
        <section className="rounded-2xl border border-hairline bg-surface p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-hairline-soft text-ink">
              <Sparkles className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-medium text-ink">
                Empieza en menos de un minuto
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-subtle">
                Agrega tu primer cliente comprador o vendedor. Luego guarda una propiedad y te
                mostramos al instante con quién hace mejor pareja.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/clients/new"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-white hover:bg-interaction"
                >
                  + Agregar primer cliente
                </Link>
                <Link
                  href="/properties?new=1"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-hairline bg-surface px-4 text-sm font-medium text-ink hover:bg-hairline-soft"
                >
                  + Guardar propiedad
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      <StatsCards
        totalClients={totalClients}
        activeBuyers={activeBuyers}
        totalProperties={totalProperties ?? 0}
        overdueFollowUps={overdueFollowUps}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <TodayFollowUps
          followUps={(followUpsRes.data ?? []) as unknown as FollowUpItem[]}
        />
        <RecentClients
          clients={(recentClientsRes.data ?? []) as Client[]}
        />
      </div>
    </div>
  )
}
