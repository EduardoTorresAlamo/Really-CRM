'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  deleteFollowUpAction,
  rescheduleFollowUpAction,
  toggleFollowUpAction,
} from '@/app/actions/followUps'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  addDaysToDateString,
  formatDatePR,
  getTodayInPR,
} from '@/lib/timezone'
import { getTelUrl, getWhatsAppUrl } from '@/lib/contact'
import { toast } from 'sonner'
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FollowUp } from '@/types/followUp'

interface FollowUpCardProps {
  followUp: FollowUp
  clientName?: string | null
  clientPhone?: string | null
  onDelete: (id: string) => void
  onComplete: (id: string) => void
  onReschedule?: (id: string, nextDate: string) => void
}

export default function FollowUpCard({
  followUp,
  clientName,
  clientPhone,
  onDelete,
  onComplete,
  onReschedule,
}: FollowUpCardProps) {
  const [loading, setLoading] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [confirmReminderOpen, setConfirmReminderOpen] = useState(false)
  const [emailSent, setEmailSent] = useState(followUp.email_sent)

  const todayPR = getTodayInPR()
  const tomorrowPR = addDaysToDateString(todayPR, 1)
  const isOverdue = !followUp.completed && followUp.scheduled_date < todayPR
  const isDueToday = !followUp.completed && followUp.scheduled_date === todayPR

  const waUrl = getWhatsAppUrl(
    clientPhone,
    clientName
      ? `¡Hola ${clientName.split(' ')[0]}! Te escribo para dar seguimiento a nuestra conversación.`
      : undefined
  )
  const telUrl = getTelUrl(clientPhone)

  async function handleToggleComplete(nextCompleted: boolean) {
    setLoading(true)
    const result = await toggleFollowUpAction(
      followUp.id,
      nextCompleted,
      followUp.client_id
    )
    setLoading(false)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    toast.success(
      nextCompleted
        ? 'Seguimiento marcado como completado'
        : 'Seguimiento movido a pendientes'
    )
    onComplete(followUp.id)
  }

  async function handleRescheduleTomorrow() {
    setLoading(true)
    const result = await rescheduleFollowUpAction(
      followUp.id,
      tomorrowPR,
      followUp.client_id
    )
    setLoading(false)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    toast.success(`Reprogramado para mañana (${formatDatePR(tomorrowPR, 'short')})`)
    onReschedule?.(followUp.id, tomorrowPR)
  }

  async function handleConfirmDelete() {
    setLoading(true)
    const result = await deleteFollowUpAction(followUp.id, followUp.client_id)
    setLoading(false)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    setConfirmDeleteOpen(false)
    toast.success('Seguimiento eliminado')
    onDelete(followUp.id)
  }

  async function handleConfirmSendReminder() {
    setSendingEmail(true)
    try {
      const res = await fetch('/api/send-followup-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ followUpId: followUp.id }),
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) {
        toast.error(data.error ?? 'No se pudo enviar el recordatorio.')
        return
      }
      setEmailSent(true)
      setConfirmReminderOpen(false)
      toast.success('Recordatorio enviado a tu correo personal')
    } catch {
      toast.error('No se pudo enviar el recordatorio por correo.')
    } finally {
      setSendingEmail(false)
    }
  }

  return (
    <>
      <Card
        className={cn(
          'ring-hairline',
          followUp.completed && 'opacity-70',
          isOverdue && 'border-red-300 bg-red-50/70',
          isDueToday && 'border-amber-300 bg-amber-50/70'
        )}
      >
        <CardContent className="space-y-3 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <Clock
                className={cn(
                  'mt-0.5 h-4 w-4 shrink-0',
                  followUp.completed
                    ? 'text-emerald-600'
                    : isOverdue
                      ? 'text-red-600'
                      : isDueToday
                        ? 'text-amber-600'
                        : 'text-ink-subtle'
                )}
              />
              <div className="min-w-0">
                {clientName && (
                  <Link
                    href={`/clients/${followUp.client_id}?tab=followups`}
                    className="block truncate text-base font-medium text-ink underline-offset-4 hover:underline"
                  >
                    {clientName}
                  </Link>
                )}
                <p
                  className={cn(
                    'text-sm font-medium',
                    followUp.completed && 'line-through text-ink-subtle'
                  )}
                >
                  {formatDatePR(followUp.scheduled_date, 'full')}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {isOverdue && (
                    <span className="inline-flex rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                      Atrasado
                    </span>
                  )}
                  {isDueToday && (
                    <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                      Para hoy
                    </span>
                  )}
                  {followUp.completed && (
                    <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                      Completado
                    </span>
                  )}
                  {emailSent && !followUp.completed && (
                    <span className="inline-flex rounded-full border border-hairline bg-surface px-2 py-0.5 text-xs text-ink-subtle">
                      Recordatorio enviado
                    </span>
                  )}
                </div>
              </div>
            </div>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Eliminar seguimiento"
              className="shrink-0 text-destructive hover:text-destructive"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={loading}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>

          {followUp.notes && (
            <p className="rounded-lg border border-hairline-soft bg-surface/85 px-3 py-2 text-sm text-ink-soft">
              {followUp.notes}
            </p>
          )}

          {!followUp.completed ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                className="flex-1 sm:flex-initial"
                onClick={() => handleToggleComplete(true)}
                disabled={loading}
              >
                <CheckCircle2 className="h-4 w-4" />
                Listo
              </Button>

              {followUp.scheduled_date <= todayPR && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleRescheduleTomorrow}
                  disabled={loading}
                >
                  <CalendarPlus className="h-4 w-4" />
                  Mañana
                </Button>
              )}

              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 md:min-h-8 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-sm font-medium text-emerald-900 transition-colors hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </a>
              )}

              {telUrl && (
                <a
                  href={telUrl}
                  className="inline-flex min-h-11 md:min-h-8 items-center justify-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft"
                >
                  <Phone className="h-4 w-4" />
                  Llamar
                </a>
              )}

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setConfirmReminderOpen(true)}
                disabled={sendingEmail}
              >
                <Mail className="h-4 w-4" />
                Recordarme
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleToggleComplete(false)}
              disabled={loading}
            >
              <RotateCcw className="h-4 w-4" />
              Reabrir seguimiento
            </Button>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="¿Eliminar este seguimiento?"
        description="Si ya no necesitas darle seguimiento en esta fecha, puedes eliminarlo. Esta acción no se puede deshacer."
        confirmLabel="Sí, eliminar"
        destructive
        loading={loading}
        onConfirm={handleConfirmDelete}
      />

      <ConfirmDialog
        open={confirmReminderOpen}
        onOpenChange={setConfirmReminderOpen}
        title="¿Enviar recordatorio a tu correo?"
        description="Este correo te llegará únicamente a ti para recordarte este seguimiento. Nunca se envía nada al cliente."
        confirmLabel={sendingEmail ? 'Enviando…' : 'Enviar a mi correo'}
        loading={sendingEmail}
        onConfirm={handleConfirmSendReminder}
      />
    </>
  )
}
