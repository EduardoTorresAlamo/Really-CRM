'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale/es'
import { createFollowUpAction } from '@/app/actions/followUps'
import { Button, buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { formatDatePR, getQuickFollowUpDates } from '@/lib/timezone'
import { CalendarIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

interface FollowUpFormProps {
  clientId: string
  realtorId?: string
  clientName?: string
  onSuccess: () => void
  onCancel: () => void
}

export default function FollowUpForm({
  clientId,
  clientName,
  onSuccess,
  onCancel,
}: FollowUpFormProps) {
  const presets = getQuickFollowUpDates()
  const [selectedDateStr, setSelectedDateStr] = useState<string>(presets.tomorrow)
  const [calDate, setCalDate] = useState<Date | undefined>(undefined)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [calOpen, setCalOpen] = useState(false)

  const quickButtons = [
    { label: 'Hoy', value: presets.today },
    { label: 'Mañana', value: presets.tomorrow },
    { label: 'En 3 días', value: presets.inThreeDays },
    { label: 'En 1 semana', value: presets.nextWeek },
  ]

  async function handleSave() {
    if (!selectedDateStr) {
      toast.error('Elige una fecha para el seguimiento.')
      return
    }
    setSaving(true)
    const result = await createFollowUpAction({
      client_id: clientId,
      scheduled_date: selectedDateStr,
      notes: notes.trim() || null,
    })
    setSaving(false)

    if (!result.ok) {
      toast.error(result.error)
      return
    }

    toast.success(`Seguimiento agendado para ${formatDatePR(selectedDateStr, 'short')}`)
    onSuccess()
  }

  return (
    <div className="space-y-4 rounded-xl border border-hairline bg-surface p-4">
      <div className="space-y-2">
        <Label>
          {clientName ? `¿Cuándo hablar con ${clientName}?` : '¿Cuándo dar seguimiento?'}
        </Label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {quickButtons.map((btn) => {
            const active = selectedDateStr === btn.value
            return (
              <button
                key={btn.value}
                type="button"
                onClick={() => {
                  setSelectedDateStr(btn.value)
                  setCalDate(undefined)
                }}
                className={cn(
                  'min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors',
                  active
                    ? 'border-ink bg-ink text-white'
                    : 'border-hairline bg-surface text-ink hover:bg-hairline-soft'
                )}
              >
                {btn.label}
              </button>
            )
          })}
        </div>

        <Popover open={calOpen} onOpenChange={setCalOpen}>
          <PopoverTrigger
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'w-full justify-start text-left font-normal'
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4 text-ink-subtle" />
            {selectedDateStr
              ? `Fecha elegida: ${formatDatePR(selectedDateStr, 'full')}`
              : 'Elegir otra fecha en el calendario'}
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              locale={es}
              selected={calDate}
              onSelect={(d) => {
                if (d) {
                  setCalDate(d)
                  setSelectedDateStr(format(d, 'yyyy-MM-dd'))
                }
                setCalOpen(false)
              }}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="followup-notes">Nota privada para ti (opcional)</Label>
        <Textarea
          id="followup-notes"
          rows={3}
          placeholder="Ej. Llamar para confirmar precualificación o coordinar visita el sábado..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="button" onClick={handleSave} disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar seguimiento'}
        </Button>
      </div>
    </div>
  )
}
