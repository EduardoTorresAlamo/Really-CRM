'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import TemplatePicker from '@/components/templates/TemplatePicker'
import { applyTemplate, usesPropertyAddressToken } from '@/lib/email/templates'
import { toast } from 'sonner'
import { AlertCircle, ArrowLeft, Eye, Send } from 'lucide-react'

export interface EmailRecipient {
  id: string
  name: string
  email?: string | null
  email_opt_out?: boolean
}

interface BulkEmailModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selected: EmailRecipient[]
  onSent: () => void
}

export default function BulkEmailModal({
  open,
  onOpenChange,
  selected,
  onSent,
}: BulkEmailModalProps) {
  const [step, setStep] = useState<'compose' | 'preview'>('compose')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [propertyAddress, setPropertyAddress] = useState('')
  const [sending, setSending] = useState(false)

  const eligibleRecipients = selected.filter(
    (c) => Boolean(c.email?.trim()) && !c.email_opt_out
  )
  const noEmailCount = selected.filter((c) => !c.email?.trim()).length
  const optOutCount = selected.filter((c) => c.email?.trim() && c.email_opt_out).length

  const needsPropertyAddress =
    usesPropertyAddressToken(subject) || usesPropertyAddressToken(message)

  function handleOpenPreview() {
    if (eligibleRecipients.length === 0) {
      toast.error('Ninguno de los clientes seleccionados tiene un correo disponible.')
      return
    }
    if (!subject.trim() || !message.trim()) {
      toast.error('Escribe el asunto y el mensaje antes de continuar.')
      return
    }
    if (needsPropertyAddress && !propertyAddress.trim()) {
      toast.error('Escribe la dirección o zona de la propiedad para completar el mensaje.')
      return
    }
    setStep('preview')
  }

  async function handleConfirmSend() {
    setSending(true)
    try {
      const res = await fetch('/api/bulk-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientIds: eligibleRecipients.map((c) => c.id),
          subject: subject.trim(),
          body: message.trim(),
          propertyAddress: propertyAddress.trim() || null,
          confirmed: true,
        }),
      })
      const data = (await res.json()) as {
        sent?: number
        failed?: number
        skippedNoEmail?: number
        skippedOptOut?: number
        error?: string
      }

      if (!res.ok) {
        toast.error(data.error ?? 'No se pudieron enviar los correos.')
        return
      }

      if ((data.failed ?? 0) > 0 && (data.sent ?? 0) === 0) {
        toast.error(
          'No se pudo entregar el correo. Verifica la configuración del servicio de envío.'
        )
        return
      }

      const parts: string[] = [
        `Enviado${data.sent === 1 ? '' : 's'}: ${data.sent ?? 0}`,
      ]
      if ((data.failed ?? 0) > 0) parts.push(`Fallidos: ${data.failed}`)
      if ((data.skippedNoEmail ?? 0) > 0) parts.push(`Sin correo: ${data.skippedNoEmail}`)

      toast.success(parts.join(' · '))
      setSubject('')
      setMessage('')
      setPropertyAddress('')
      setStep('compose')
      onOpenChange(false)
      onSent()
    } catch {
      toast.error('Error de conexión al intentar enviar los correos.')
    } finally {
      setSending(false)
    }
  }

  function handleClose(nextOpen: boolean) {
    if (sending) return
    if (!nextOpen) setStep('compose')
    onOpenChange(nextOpen)
  }

  const sampleRecipient = eligibleRecipients[0]
  const previewSubject = sampleRecipient
    ? applyTemplate(subject, {
        clientName: sampleRecipient.name,
        propertyAddress: propertyAddress.trim() || null,
      })
    : subject
  const previewBody = sampleRecipient
    ? applyTemplate(message, {
        clientName: sampleRecipient.name,
        propertyAddress: propertyAddress.trim() || null,
      })
    : message

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {step === 'compose'
              ? `Escribir correo (${eligibleRecipients.length} ${
                  eligibleRecipients.length === 1 ? 'cliente' : 'clientes'
                })`
              : 'Vista previa antes de enviar'}
          </DialogTitle>
          <DialogDescription>
            {step === 'compose'
              ? 'Primero revisa el texto. Nada se envía hasta que veas la vista previa y confirmes.'
              : 'Así es exactamente como le llegará el mensaje al cliente.'}
          </DialogDescription>
        </DialogHeader>

        {step === 'compose' ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-hairline-soft bg-canvas px-3.5 py-2.5 text-xs text-ink-subtle">
              <span>
                <strong className="text-ink">{eligibleRecipients.length}</strong> con correo listo
              </span>
              {noEmailCount > 0 && <span> · {noEmailCount} sin correo</span>}
              {optOutCount > 0 && <span> · {optOutCount} no desean correos</span>}
            </div>

            {eligibleRecipients.length === 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>
                  Ninguno de estos clientes tiene correo disponible para enviar. Contáctalos por
                  WhatsApp o teléfono.
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Mensaje guardado (opcional)</Label>
              <TemplatePicker
                onSelect={(t) => {
                  setSubject(t.subject)
                  setMessage(t.body)
                }}
              />
            </div>

            {needsPropertyAddress && (
              <div className="space-y-1.5">
                <Label htmlFor="bulk-property-address">
                  Dirección o zona de la propiedad *
                </Label>
                <Input
                  id="bulk-property-address"
                  value={propertyAddress}
                  onChange={(e) => setPropertyAddress(e.target.value)}
                  placeholder="Ej. Urb. Villa Caparra, Guaynabo"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="bulk-subject">Asunto *</Label>
              <Input
                id="bulk-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ej. Nueva propiedad en Guaynabo"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bulk-message">Mensaje *</Label>
              <Textarea
                id="bulk-message"
                rows={7}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Escribe tu mensaje aquí…"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
              Se enviará a <strong>{eligibleRecipients.length}</strong> persona
              {eligibleRecipients.length === 1 ? '' : 's'}:{' '}
              {eligibleRecipients
                .slice(0, 4)
                .map((c) => `${c.name} (${c.email})`)
                .join(', ')}
              {eligibleRecipients.length > 4
                ? ` y ${eligibleRecipients.length - 4} más.`
                : '.'}
            </div>

            <div className="space-y-2 rounded-xl border border-hairline bg-surface p-4">
              <p className="text-xs font-medium text-ink-subtle">
                Asunto: <span className="text-ink">{previewSubject}</span>
              </p>
              <div className="border-t border-hairline-soft pt-3 text-sm whitespace-pre-wrap text-ink">
                {previewBody}
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          {step === 'compose' ? (
            <>
              <Button type="button" variant="outline" onClick={() => handleClose(false)}>
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={handleOpenPreview}
                disabled={eligibleRecipients.length === 0}
              >
                <Eye className="h-4 w-4" />
                Revisar vista previa
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep('compose')}
                disabled={sending}
              >
                <ArrowLeft className="h-4 w-4" />
                Editar mensaje
              </Button>
              <Button type="button" onClick={handleConfirmSend} disabled={sending}>
                <Send className="h-4 w-4" />
                {sending
                  ? 'Enviando…'
                  : `Confirmar y enviar (${eligibleRecipients.length})`}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
