'use client'

import { useState } from 'react'
import DocumentCard from '@/components/documents/DocumentCard'
import DocumentUploadDialog from '@/components/documents/DocumentUploadDialog'
import { Button } from '@/components/ui/button'
import { FileText, Upload } from 'lucide-react'
import type { Document, DocStatus } from '@/types/document'

interface DocumentsTabProps {
  initialDocs: Document[]
  clientId: string
  realtorId: string
}

export default function DocumentsTab({
  initialDocs,
  clientId,
  realtorId,
}: DocumentsTabProps) {
  const [docs, setDocs] = useState<Document[]>(initialDocs)
  const [uploadOpen, setUploadOpen] = useState(false)

  function handleDelete(id: string) {
    setDocs((prev) => prev.filter((d) => d.id !== id))
  }

  function handleStatusChange(id: string, status: DocStatus) {
    setDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, doc_status: status } : d))
    )
  }

  async function handleUploadSuccess() {
    const { createClient } = await import('@/lib/supabase/client')
    const supabase = createClient()
    const { data } = await supabase
      .from('documents')
      .select('*')
      .eq('client_id', clientId)
      .eq('realtor_id', realtorId)
      .order('created_at', { ascending: false })
    if (data) setDocs(data as Document[])
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-subtle">
          {docs.length} documento{docs.length === 1 ? '' : 's'}
        </p>
        <Button size="sm" onClick={() => setUploadOpen(true)}>
          <Upload className="h-4 w-4" />
          Subir documento
        </Button>
      </div>

      {docs.length === 0 ? (
        <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
          <FileText className="mx-auto h-7 w-7 text-ink-subtle" />
          <p className="mt-2.5 text-sm font-medium text-ink">
            Todavía no hay documentos guardados
          </p>
          <p className="mt-1 text-xs text-ink-subtle">
            Guarda aquí cartas de precualificación, identificaciones o contratos.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => setUploadOpen(true)}
          >
            <Upload className="h-4 w-4" />
            Subir primer documento
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {docs.map((doc) => (
            <DocumentCard
              key={doc.id}
              doc={doc}
              onDelete={handleDelete}
              onStatusChange={handleStatusChange}
            />
          ))}
        </div>
      )}

      <DocumentUploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        clientId={clientId}
        realtorId={realtorId}
        onSuccess={handleUploadSuccess}
      />
    </div>
  )
}
