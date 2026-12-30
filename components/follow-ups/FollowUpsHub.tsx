'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import FollowUpCard from '@/components/follow-ups/FollowUpCard'
import FollowUpForm from '@/components/follow-ups/FollowUpForm'
import { getTodayInPR } from '@/lib/timezone'
import { CalendarPlus, CheckCircle2, Users } from 'lucide-react'
import type { FollowUp } from '@/types/followUp'

export interface FollowUpWithClient extends FollowUp {
  clients: {
    id: string
    name: string
    phone: string | null
    email: string | null
  } | null
}

export interface SimpleClientOption {
  id: string
  name: string
}

interface FollowUpsHubProps {
  initialFollowUps: FollowUpWithClient[]
  clients: SimpleClientOption[]
  openNewOnMount?: boolean
}

export default function FollowUpsHub({
  initialFollowUps,
  clients,
  openNewOnMount = false,
}: FollowUpsHubProps) {
  const router = useRouter()
  const [items, setItems] = useState<FollowUpWithClient[]>(initialFollowUps)
  const [tab, setTab] = useState<'pending' | 'completed'>('pending')
  const [dialogOpen, setDialogOpen] = useState(openNewOnMount)
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id ?? '')

  const todayPR = getTodayInPR()

  const pending = items.filter((f) => !f.completed)
  const completed = items.filter((f) => f.completed)

  const overdue = pending.filter((f) => f.scheduled_date < todayPR)
  const todayItems = pending.filter((f) => f.scheduled_date === todayPR)
  const upcoming = pending.filter((f) => f.scheduled_date > todayPR)

  function handleDeleted(id: string) {
    setItems((prev) => prev.filter((f) => f.id !== id))
    router.refresh()
  }

  function handleToggled(id: string) {
    setItems((prev) =>
      prev.map((f) =>
        f.id === id
          ? {
              ...f,
              completed: !f.completed,
              completed_at: !f.completed ? new Date().toISOString() : null,
            }
          : f
      )
    )
    router.refresh()
  }

  function handleRescheduled(id: string, nextDate: string) {
    setItems((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, scheduled_date: nextDate, email_sent: false } : f
      )
    )
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-normal text-ink sm:text-[2rem]">Seguimientos</h1>
          <p className="mt-1 text-sm text-ink-subtle">
            {pending.length === 0
              ? 'Estás al día con todos tus seguimientos.'
              : `Tienes ${pending.length} seguimiento${pending.length === 1 ? '' : 's'} pendiente${pending.length === 1 ? '' : 's'}.`}
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          onClick={() => setDialogOpen(true)}
          disabled={clients.length === 0}
        >
          <CalendarPlus className="h-4 w-4" />
          Agendar seguimiento
        </Button>
      </div>

      {/* Simple 2-tab switch */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:inline-grid sm:w-auto sm:min-w-[300px]">
        <button
          type="button"
          onClick={() => setTab('pending')}
          className={`min-h-11 rounded-lg px-4 text-sm font-medium transition-colors ${
            tab === 'pending'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-ink-subtle hover:text-ink'
          }`}
        >
          Pendientes ({pending.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('completed')}
          className={`min-h-11 rounded-lg px-4 text-sm font-medium transition-colors ${
            tab === 'completed'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-ink-subtle hover:text-ink'
          }`}
        >
          Completados ({completed.length})
        </button>
      </div>

      {clients.length === 0 && items.length === 0 ? (
        <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
          <Users className="mx-auto h-8 w-8 text-ink-subtle" />
          <h2 className="mt-3 text-base font-medium text-ink">
            Primero guarda un cliente
          </h2>
          <p className="mt-1 text-sm text-ink-subtle">
            Cuando tengas al menos un comprador o vendedor, podrás agendar llamadas y visitas aquí.
          </p>
          <Link
            href="/clients/new"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-ink px-5 text-sm font-medium text-white hover:bg-interaction"
          >
            + Agregar primer cliente
          </Link>
        </div>
      ) : tab === 'pending' ? (
        pending.length === 0 ? (
          <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
            <h2 className="mt-3 text-base font-medium text-ink">
              ¡Todo al día!
            </h2>
            <p className="mt-1 text-sm text-ink-subtle">
              No tienes seguimientos pendientes por ahora.
            </p>
            <Button
              type="button"
              className="mt-5"
              onClick={() => setDialogOpen(true)}
            >
              <CalendarPlus className="h-4 w-4" />
              Agendar seguimiento
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {overdue.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-red-700">
                  Atrasados ({overdue.length})
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {overdue.map((fu) => (
                    <FollowUpCard
                      key={fu.id}
                      followUp={fu}
                      clientName={fu.clients?.name}
                      clientPhone={fu.clients?.phone}
                      onDelete={handleDeleted}
                      onComplete={handleToggled}
                      onReschedule={handleRescheduled}
                    />
                  ))}
                </div>
              </section>
            )}

            {todayItems.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-amber-800">
                  Para hoy ({todayItems.length})
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {todayItems.map((fu) => (
                    <FollowUpCard
                      key={fu.id}
                      followUp={fu}
                      clientName={fu.clients?.name}
                      clientPhone={fu.clients?.phone}
                      onDelete={handleDeleted}
                      onComplete={handleToggled}
                      onReschedule={handleRescheduled}
                    />
                  ))}
                </div>
              </section>
            )}

            {upcoming.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-subtle">
                  Próximos ({upcoming.length})
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {upcoming.map((fu) => (
                    <FollowUpCard
                      key={fu.id}
                      followUp={fu}
                      clientName={fu.clients?.name}
                      clientPhone={fu.clients?.phone}
                      onDelete={handleDeleted}
                      onComplete={handleToggled}
                      onReschedule={handleRescheduled}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )
      ) : completed.length === 0 ? (
        <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
          <p className="text-sm text-ink-subtle">
            Todavía no has completado seguimientos.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {completed.map((fu) => (
            <FollowUpCard
              key={fu.id}
              followUp={fu}
              clientName={fu.clients?.name}
              clientPhone={fu.clients?.phone}
              onDelete={handleDeleted}
              onComplete={handleToggled}
              onReschedule={handleRescheduled}
            />
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Agendar seguimiento</DialogTitle>
          </DialogHeader>

          {clients.length === 0 ? (
            <div className="space-y-3 py-2">
              <p className="text-sm text-ink-subtle">
                Necesitas crear un cliente primero para poder agendar un seguimiento.
              </p>
              <Link
                href="/clients/new"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-ink px-4 text-sm font-medium text-white"
              >
                + Nuevo cliente
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="followup-client-select">Cliente *</Label>
                <select
                  id="followup-client-select"
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-base md:text-sm"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {selectedClientId && (
                <FollowUpForm
                  clientId={selectedClientId}
                  clientName={clients.find((c) => c.id === selectedClientId)?.name}
                  onSuccess={() => {
                    setDialogOpen(false)
                    router.refresh()
                  }}
                  onCancel={() => setDialogOpen(false)}
                />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
