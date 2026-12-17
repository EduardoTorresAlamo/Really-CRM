'use client'

import { useState } from 'react'
import { deleteDocumentAction, updateDocumentStatusAction } from '@/app/actions/documents'
import { getSignedUrl } from '@/lib/storage/uploadFile'
import { DOC_TYPE_LABELS } from '@/lib/constants/labels'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import DocumentStatusBadge from './DocumentStatusBadge'
import { toast } from 'sonner'
import { Download, FileText, Trash2 } from 'lucide-react'
import type { Document, DocStatus } from '@/types/document'

interface DocumentCardProps {
  doc: Document
  onDelete: (id: string) => void
  onStatusChange: (id: string, status: DocStatus) => void
}

export default function DocumentCard({
  doc,
  onDelete,
  onStatusChange,
}: DocumentCardProps) {
  const [deleting, setDeleting] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  async function handleDownload() {
    if (!doc.file_url) return
    if (/^https?:\/\//i.test(doc.file_url)) {
      window.open(doc.file_url, '_blank', 'noopener,noreferrer')
      return
    }
    setDownloading(true)
    try {
      const signed = await getSignedUrl('documents', doc.file_url, 3600)
      window.open(signed, '_blank', 'noopener,noreferrer')
    } catch {
      toast.error('No se pudo abrir el documento.')
    } finally {
      setDownloading(false)
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true)
    const result = await deleteDocumentAction(doc.id, doc.client_id)
    setDeleting(false)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    setConfirmOpen(false)
    toast.success('Documento eliminado')
    onDelete(doc.id)
  }

  async function handleStatusChange(status: DocStatus) {
    const result = await updateDocumentStatusAction(doc.id, doc.client_id, status)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    onStatusChange(doc.id, status)
    toast.success('Estado actualizado')
  }

  return (
    <>
      <Card className="ring-hairline">
        <CardContent className="space-y-3 pt-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-4 w-4 shrink-0 text-ink-subtle" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  {doc.file_name ?? 'Documento'}
                </p>
                <p className="text-xs text-ink-subtle">
                  {DOC_TYPE_LABELS[doc.doc_type] ?? doc.doc_type}
                </p>
              </div>
            </div>
            <DocumentStatusBadge status={doc.doc_status} />
          </div>

          {doc.notes && (
            <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-ink-soft">
              {doc.notes}
            </p>
          )}

          <div className="flex items-center justify-between gap-2">
            <select
              aria-label="Cambiar estado del documento"
              value={doc.doc_status}
              onChange={(e) => handleStatusChange(e.target.value as DocStatus)}
              className="min-h-11 md:min-h-8 rounded-lg border border-input bg-surface px-2.5 text-sm md:text-xs"
            >
              <option value="pending">Pendiente</option>
              <option value="received">Recibido</option>
              <option value="verified">Verificado</option>
            </select>
            <div className="flex gap-1">
              {doc.file_url && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Abrir documento"
                  onClick={handleDownload}
                  disabled={downloading}
                >
                  <Download className="h-4 w-4" />
                </Button>
              )}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Eliminar documento"
                className="text-destructive hover:text-destructive"
                onClick={() => setConfirmOpen(true)}
                disabled={deleting}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="¿Eliminar este documento?"
        description="El archivo se borrará de forma permanente de la ficha de este cliente."
        confirmLabel="Sí, eliminar"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </>
  )
}
