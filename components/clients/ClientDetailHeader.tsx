'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { deleteClientAction, updateClientStageAction } from '@/app/actions/clients'
import { CLIENT_STAGE_OPTIONS } from '@/lib/constants/labels'
import { getTelUrl, getWhatsAppUrl } from '@/lib/contact'
import { Button, buttonVariants } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import ClientTypeBadge from './ClientTypeBadge'
import ClientStageBadge from './ClientStageBadge'
import BulkEmailModal from './BulkEmailModal'
import { toast } from 'sonner'
import {
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Client, ClientStage } from '@/types/client'

export default function ClientDetailHeader({ client }: { client: Client }) {
  const router = useRouter()
  const [stage, setStage] = useState<ClientStage>(client.stage ?? 'lead')
  const [updatingStage, setUpdatingStage] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const waUrl = getWhatsAppUrl(
    client.phone,
    `¡Hola ${client.name.split(' ')[0]}! Te saluda tu corredora de bienes raíces.`
  )
  const telUrl = getTelUrl(client.phone)

  async function handleStageChange(nextStage: ClientStage) {
    const prev = stage
    setStage(nextStage)
    setUpdatingStage(true)
    const res = await updateClientStageAction(client.id, nextStage)
    setUpdatingStage(false)
    if (!res.ok) {
      setStage(prev)
      toast.error(res.error)
      return
    }
    toast.success('Etapa actualizada')
    router.refresh()
  }

  async function handleDelete() {
    setDeleting(true)
    const res = await deleteClientAction(client.id)
    setDeleting(false)
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    toast.success('Cliente eliminado')
    router.push('/clients')
    router.refresh()
  }

  return (
    <>
      <div className="rounded-2xl border border-hairline bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-normal tracking-tight text-ink">
              {client.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <ClientTypeBadge type={client.client_type} />
              <ClientStageBadge stage={stage} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="detail-stage-select" className="sr-only">
              Cambiar etapa
            </label>
            <select
              id="detail-stage-select"
              value={stage}
              disabled={updatingStage}
              onChange={(e) => handleStageChange(e.target.value as ClientStage)}
              className="min-h-11 md:min-h-9 rounded-lg border border-hairline bg-surface px-3 text-sm font-medium text-ink"
            >
              {CLIENT_STAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Etapa: {opt.label}
                </option>
              ))}
            </select>

            <Link
              href={`/clients/${client.id}/edit`}
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            >
              <Pencil className="h-4 w-4" />
              Editar
            </Link>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Eliminar cliente"
              className="text-destructive hover:text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-hairline-soft pt-3">
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-medium text-emerald-900 hover:bg-emerald-100"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
          )}
          {telUrl && (
            <a
              href={telUrl}
              className="inline-flex min-h-11 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-4 text-sm font-medium text-ink hover:bg-hairline-soft"
            >
              <Phone className="h-4 w-4" />
              Llamar
            </a>
          )}
          {client.email && !client.email_opt_out && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setEmailOpen(true)}
            >
              <Mail className="h-4 w-4" />
              Enviar correo
            </Button>
          )}
        </div>
      </div>

      <BulkEmailModal
        open={emailOpen}
        onOpenChange={setEmailOpen}
        selected={[
          {
            id: client.id,
            name: client.name,
            email: client.email,
            email_opt_out: client.email_opt_out,
          },
        ]}
        onSent={() => router.refresh()}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`¿Eliminar a ${client.name}?`}
        description="Se borrará este cliente junto con sus seguimientos, documentos e historial. Esta acción no se puede deshacer."
        confirmLabel="Sí, eliminar cliente"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />
    </>
  )
}
