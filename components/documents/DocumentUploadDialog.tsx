'use client'

import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { uploadFile } from '@/lib/storage/uploadFile'
import { DOC_TYPE_LABELS } from '@/lib/constants/labels'
import { toFriendlySpanishError } from '@/lib/errors'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import type { DocType } from '@/types/document'

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024 // 10 MB
const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp', 'doc', 'docx'])

const DOC_TYPES: { value: DocType; label: string }[] = [
  { value: 'pre_approval_letter', label: DOC_TYPE_LABELS.pre_approval_letter },
  { value: 'id', label: DOC_TYPE_LABELS.id },
  { value: 'contract', label: DOC_TYPE_LABELS.contract },
  { value: 'other', label: DOC_TYPE_LABELS.other },
]

function sanitizeStorageFileName(rawName: string): string {
  const normalized = rawName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return normalized.slice(0, 80) || 'documento'
}

interface DocumentUploadDialogProps {
  open: boolean
  onClose: () => void
  clientId: string
  realtorId: string
  onSuccess: () => void
}

export default function DocumentUploadDialog({
  open,
  onClose,
  clientId,
  realtorId,
  onSuccess,
}: DocumentUploadDialogProps) {
  const supabase = createClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [docType, setDocType] = useState<DocType>('pre_approval_letter')
  const [notes, setNotes] = useState('')
  const [uploading, setUploading] = useState(false)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null
    if (!picked) {
      setFile(null)
      return
    }
    const ext = picked.name.split('.').pop()?.toLowerCase() ?? ''
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      toast.error('Solo puedes subir PDF, fotos (JPG, PNG, WebP) o documentos de Word.')
      e.target.value = ''
      setFile(null)
      return
    }
    if (picked.size > MAX_DOCUMENT_BYTES) {
      toast.error('Ese archivo pesa más de 10 MB. Sube uno más liviano.')
      e.target.value = ''
      setFile(null)
      return
    }
    setFile(picked)
  }

  async function handleUpload() {
    if (!file) {
      toast.error('Selecciona un archivo primero.')
      return
    }

    setUploading(true)
    const safeName = sanitizeStorageFileName(file.name)
    const path = `${realtorId}/${clientId}/${Date.now()}_${safeName}`

    try {
      await uploadFile('documents', path, file)

      const { error } = await supabase.from('documents').insert({
        client_id: clientId,
        realtor_id: realtorId,
        doc_type: docType,
        doc_status: 'received',
        file_url: path,
        file_name: file.name,
        notes: notes.trim() || null,
      })

      if (error) {
        // Roll back storage file so failed DB writes never leave orphaned blobs
        await supabase.storage.from('documents').remove([path])
        throw new Error(error.message)
      }

      toast.success('Documento guardado')
      onSuccess()
      handleClose()
    } catch (err) {
      toast.error(
        toFriendlySpanishError(err, 'No se pudo subir el documento. Intenta de nuevo.')
      )
    } finally {
      setUploading(false)
    }
  }

  function handleClose() {
    if (uploading) return
    setFile(null)
    setDocType('pre_approval_letter')
    setNotes('')
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Subir documento</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="doc-type-select">Tipo de documento</Label>
            <select
              id="doc-type-select"
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocType)}
              className="min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-base md:text-sm"
            >
              {DOC_TYPES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-file-input">Archivo (máx. 10 MB)</Label>
            <Input
              id="doc-file-input"
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
              onChange={handleFileChange}
            />
            {file && (
              <p className="text-xs text-ink-subtle truncate">
                Seleccionado: {file.name}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-notes-input">Notas (opcional)</Label>
            <Textarea
              id="doc-notes-input"
              rows={3}
              placeholder="Ej. Carta vigente hasta marzo, aprobada por $290,000…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={handleClose} disabled={uploading}>
            Cancelar
          </Button>
          <Button type="button" onClick={handleUpload} disabled={uploading}>
            {uploading ? 'Subiendo…' : 'Guardar documento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
