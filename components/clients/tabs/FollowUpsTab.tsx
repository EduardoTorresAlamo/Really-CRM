'use client'

import { useState } from 'react'
import FollowUpCard from '@/components/follow-ups/FollowUpCard'
import FollowUpForm from '@/components/follow-ups/FollowUpForm'
import { Button } from '@/components/ui/button'
import { CalendarPlus, Plus } from 'lucide-react'
import type { FollowUp } from '@/types/followUp'

interface FollowUpsTabProps {
  initialFollowUps: FollowUp[]
  clientId: string
  clientName: string
  clientPhone?: string | null
  realtorId: string
}

export default function FollowUpsTab({
  initialFollowUps,
  clientId,
  clientName,
  clientPhone,
  realtorId,
}: FollowUpsTabProps) {
  const [followUps, setFollowUps] = useState<FollowUp[]>(initialFollowUps)
  const [showForm, setShowForm] = useState(false)

  function handleDelete(id: string) {
    setFollowUps((prev) => prev.filter((f) => f.id !== id))
  }

  function handleComplete(id: string) {
    setFollowUps((prev) =>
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
  }

  function handleReschedule(id: string, nextDate: string) {
    setFollowUps((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, scheduled_date: nextDate, email_sent: false } : f
      )
    )
  }

  async function handleSuccess() {
    setShowForm(false)
    const { createClient } = await import('@/lib/supabase/client')
    const supabase = createClient()
    const { data } = await supabase
      .from('follow_ups')
      .select('*')
      .eq('client_id', clientId)
      .eq('realtor_id', realtorId)
      .order('scheduled_date', { ascending: false })
    if (data) setFollowUps(data as FollowUp[])
  }

  const pending = followUps.filter((f) => !f.completed)
  const completed = followUps.filter((f) => f.completed)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-subtle">
          {pending.length} pendiente{pending.length === 1 ? '' : 's'} · {completed.length}{' '}
          completado{completed.length === 1 ? '' : 's'}
        </p>
        {!showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4" />
            Agendar seguimiento
          </Button>
        )}
      </div>

      {showForm && (
        <FollowUpForm
          clientId={clientId}
          realtorId={realtorId}
          clientName={clientName}
          onSuccess={handleSuccess}
          onCancel={() => setShowForm(false)}
        />
      )}

      {followUps.length === 0 && !showForm ? (
        <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
          <CalendarPlus className="mx-auto h-7 w-7 text-ink-subtle" />
          <p className="mt-2.5 text-sm font-medium text-ink">
            Sin seguimientos agendados
          </p>
          <p className="mt-1 text-xs text-ink-subtle">
            Programa cuándo llamar o escribirle a {clientName}.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => setShowForm(true)}
          >
            <Plus className="h-4 w-4" />
            Agendar seguimiento
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {[...pending, ...completed].map((fu) => (
            <FollowUpCard
              key={fu.id}
              followUp={fu}
              clientPhone={clientPhone}
              onDelete={handleDelete}
              onComplete={handleComplete}
              onReschedule={handleReschedule}
            />
          ))}
        </div>
      )}
    </div>
  )
}
