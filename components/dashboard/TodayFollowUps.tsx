'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  rescheduleFollowUpAction,
  toggleFollowUpAction,
} from '@/app/actions/followUps'
import { addDaysToDateString, formatDatePR, getTodayInPR } from '@/lib/timezone'
import { getTelUrl, getWhatsAppUrl } from '@/lib/contact'
import { toast } from 'sonner'
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  MessageCircle,
  Phone,
} from 'lucide-react'

export interface FollowUpItem {
  id: string
  scheduled_date: string
  notes: string | null
  clients: {
    id: string
    name: string
    phone: string | null
    email: string | null
  } | null
}

interface TodayFollowUpsProps {
  followUps: FollowUpItem[]
}

export default function TodayFollowUps({ followUps }: TodayFollowUpsProps) {
  const router = useRouter()
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set())
  const [busyId, setBusyId] = useState<string | null>(null)

  const items = followUps.filter((i) => !hiddenIds.has(i.id))
  const todayPR = getTodayInPR()
  const tomorrowPR = addDaysToDateString(todayPR, 1)

  async function handleDone(item: FollowUpItem) {
    setBusyId(item.id)
    const res = await toggleFollowUpAction(item.id, true, item.clients?.id)
    setBusyId(null)
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    setHiddenIds((prev) => new Set(prev).add(item.id))
    toast.success('Seguimiento completado')
    router.refresh()
  }

  async function handleTomorrow(item: FollowUpItem) {
    setBusyId(item.id)
    const res = await rescheduleFollowUpAction(
      item.id,
      tomorrowPR,
      item.clients?.id
    )
    setBusyId(null)
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    setHiddenIds((prev) => new Set(prev).add(item.id))
    toast.success('Movido para mañana')
    router.refresh()
  }

  return (
    <Card className="ring-hairline">
      <CardHeader className="flex flex-row items-center justify-between border-b border-hairline-soft pb-3">
        <div>
          <CardTitle className="text-base font-medium text-ink">
            Pendientes de hoy y atrasados
          </CardTitle>
        </div>
        <Link
          href="/follow-ups"
          className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-medium text-ink-subtle hover:text-interaction"
        >
          Ver todos ({items.length})
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>
      <CardContent className="pt-3">
        {items.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm font-medium text-ink">No tienes pendientes para hoy.</p>
            <p className="mt-1 text-xs text-ink-subtle">
              Agenda una llamada o visita para no olvidar ningún cliente.
            </p>
            <Link
              href="/follow-ups?new=1"
              className="mt-4 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-hairline bg-surface px-4 text-sm font-medium text-ink hover:bg-hairline-soft"
            >
              <CalendarPlus className="h-4 w-4" />
              Agendar seguimiento
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((fu) => {
              const isOverdue = fu.scheduled_date < todayPR
              const waUrl = getWhatsAppUrl(
                fu.clients?.phone,
                fu.clients?.name
                  ? `¡Hola ${fu.clients.name.split(' ')[0]}! Te escribo para dar seguimiento.`
                  : undefined
              )
              const telUrl = getTelUrl(fu.clients?.phone)
              const busy = busyId === fu.id

              return (
                <div
                  key={fu.id}
                  className={`rounded-xl border p-3.5 ${
                    isOverdue
                      ? 'border-red-200 bg-red-50/70'
                      : 'border-hairline-soft bg-surface'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isOverdue
                              ? 'bg-red-100 text-red-800'
                              : 'bg-blue-100 text-blue-900'
                          }`}
                        >
                          {isOverdue ? 'Atrasado' : 'Hoy'}
                        </span>
                        <span className="text-xs text-ink-subtle">
                          {formatDatePR(fu.scheduled_date, 'short')}
                        </span>
                      </div>
                      {fu.clients?.id ? (
                        <Link
                          href={`/clients/${fu.clients.id}?tab=followups`}
                          className="mt-1 block truncate text-base font-medium text-ink hover:underline"
                        >
                          {fu.clients.name}
                        </Link>
                      ) : (
                        <p className="mt-1 text-base font-medium text-ink">Cliente</p>
                      )}
                      {fu.notes && (
                        <p className="mt-1 line-clamp-2 text-xs text-ink-subtle">
                          {fu.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleDone(fu)}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Listo
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleTomorrow(fu)}
                    >
                      <CalendarPlus className="h-4 w-4" />
                      Mañana
                    </Button>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 md:min-h-8 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-sm font-medium text-emerald-900 hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-4 w-4" />
                        WhatsApp
                      </a>
                    )}
                    {telUrl && (
                      <a
                        href={telUrl}
                        className="inline-flex min-h-11 md:min-h-8 items-center justify-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-sm font-medium text-ink hover:bg-hairline-soft"
                      >
                        <Phone className="h-4 w-4" />
                        Llamar
                      </a>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
